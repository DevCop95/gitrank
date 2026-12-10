import io
import json
import os
import unittest
import urllib.error
from email.message import Message
from unittest.mock import patch

from build_fast_multithreaded_real_stats import (
    REPOSITORIES_QUERY,
    build_global_country,
    dump_dataset,
    fetch_github_repositories,
    get_country_rotation,
    github_api_get,
    github_graphql,
    is_valid_github_username,
    scrape_live_contributions_count,
    select_country_batch,
)


class GithubApiGetTests(unittest.TestCase):
    def test_rate_limit_aborts_without_sleeping_until_reset(self):
        headers = Message()
        headers["X-RateLimit-Remaining"] = "0"
        headers["X-RateLimit-Reset"] = "4102444800"
        error = urllib.error.HTTPError(
            "https://api.github.com/users/example",
            403,
            "Forbidden",
            headers,
            io.BytesIO(b'{"message":"API rate limit exceeded"}'),
        )

        with patch.dict(os.environ, {"GIT_TOKEN": "test-token"}), patch(
            "build_fast_multithreaded_real_stats.urllib.request.urlopen",
            side_effect=error,
        ), patch("build_fast_multithreaded_real_stats.time.sleep") as sleep:
            with self.assertRaisesRegex(RuntimeError, "rate limit reached; aborting"):
                github_api_get("/users/example")

        sleep.assert_not_called()


class CountryRotationTests(unittest.TestCase):
    def test_four_batches_cover_every_country_once(self):
        next_country = None
        processed = []
        batch_sizes = []

        for _ in range(4):
            batch, next_country, _ = select_country_batch(next_country, 20)
            processed.extend(batch)
            batch_sizes.append(len(batch))

        rotation = get_country_rotation()
        self.assertEqual(batch_sizes, [20, 20, 20, 12])
        self.assertEqual(processed, rotation)
        self.assertEqual(len(processed), len(set(processed)))
        self.assertEqual(next_country, rotation[0])

    def test_first_batch_interleaves_high_activity_regions(self):
        batch, next_country, cycle_completed = select_country_batch(batch_size=20)

        self.assertTrue({
            "United States", "China", "Brazil", "India", "South Korea",
            "Philippines", "Colombia", "Japan",
        }.issubset(batch))
        self.assertEqual(next_country, "Indonesia")
        self.assertFalse(cycle_completed)

    @patch("build_fast_multithreaded_real_stats.github_graphql")
    def test_repository_metrics_paginate_until_stars_are_zero(self, graphql):
        graphql.side_effect = [
            {
                "user": {
                    "repositories": {
                        "nodes": [{
                            "isFork": False,
                            "stargazerCount": 8,
                            "primaryLanguage": {"name": "Python"},
                        }],
                        "pageInfo": {"hasNextPage": True, "endCursor": "next"},
                    }
                }
            },
            {
                "user": {
                    "repositories": {
                        "nodes": [
                            {"isFork": False, "stargazerCount": 3, "primaryLanguage": None},
                            {"isFork": False, "stargazerCount": 0, "primaryLanguage": None},
                        ],
                        "pageInfo": {"hasNextPage": True, "endCursor": "after-zero"},
                    }
                }
            },
        ]

        repositories = fetch_github_repositories("example")

        self.assertEqual(
            repositories,
            [
                {"fork": False, "stargazers_count": 8, "language": "Python"},
                {"fork": False, "stargazers_count": 3, "language": None},
                {"fork": False, "stargazers_count": 0, "language": None},
            ],
        )
        self.assertEqual([call.args[1]["cursor"] for call in graphql.call_args_list], [None, "next"])

    def test_graphql_rate_limit_aborts_without_sleeping_until_reset(self):
        response = io.BytesIO(json.dumps({
            "data": None,
            "errors": [{"type": "RATE_LIMITED", "message": "rate limit exceeded"}],
        }).encode())

        with patch.dict(os.environ, {"GIT_TOKEN": "test-token"}), patch(
            "build_fast_multithreaded_real_stats.urllib.request.urlopen",
            return_value=response,
        ), patch("build_fast_multithreaded_real_stats.time.sleep") as sleep:
            with self.assertRaisesRegex(RuntimeError, "GraphQL rate limit reached; aborting"):
                github_graphql("query { viewer { login } }", {})

        sleep.assert_not_called()


class DumpDatasetTests(unittest.TestCase):
    def test_output_is_valid_json_identical_to_input_with_one_developer_per_line(self):
        dataset = {
            "last_updated": "2026-01-01T00:00:00+00:00",
            "sync_state": {"cycle": 1},
            "countries": {
                "Spain": {
                    "code": "Spain",
                    "name": "Spain",
                    "iso": "ES",
                    "count": 2,
                    "top_developers": [
                        {"rank": 1, "login": "ana", "bio": "Niño \"quoted\" ☃"},
                        {"rank": 2, "login": "bob", "bio": ""},
                    ],
                },
                "Empty": {"code": "Empty", "name": "Empty", "iso": "EM", "count": 0, "top_developers": []},
            },
        }

        out = io.StringIO()
        dump_dataset(dataset, out)
        text = out.getvalue()

        self.assertEqual(json.loads(text), dataset)
        self.assertEqual(sum(1 for line in text.splitlines() if '"login"' in line), 2)
        self.assertTrue(text.endswith("\n"))


class ScraperRegressionTests(unittest.TestCase):
    def test_repositories_query_excludes_forks_and_orders_by_stars(self):
        self.assertIn("isFork: false", REPOSITORIES_QUERY)
        self.assertIn("field: STARGAZERS", REPOSITORIES_QUERY)

    @patch("build_fast_multithreaded_real_stats.urllib.request.urlopen")
    def test_reads_only_the_annual_graph_total(self, urlopen):
        for label, expected in [("0 contributions", 0), ("1 contribution", 1), ("12,345 contributions", 12345)]:
            with self.subTest(label=label):
                urlopen.return_value = io.BytesIO((
                    '<tool-tip>750 contributions on a day</tool-tip>'
                    f'<h2 tabindex="-1" id="js-contribution-activity-description">\n{label}\n in the last year\n</h2>'
                ).encode())
                self.assertEqual(scrape_live_contributions_count("example"), expected)

    @patch("build_fast_multithreaded_real_stats.time.sleep")
    @patch("build_fast_multithreaded_real_stats.urllib.request.urlopen")
    def test_missing_annual_heading_does_not_become_a_count(self, urlopen, _sleep):
        urlopen.side_effect = lambda *args, **kwargs: io.BytesIO(b"<tool-tip>42 contributions</tool-tip>")
        with self.assertRaisesRegex(RuntimeError, "annual total missing"):
            scrape_live_contributions_count("example")

    def test_world_includes_each_country_past_its_tenth_rank(self):
        first = [
            {"login": f"user-{rank}", "rank": rank, "estimated_commits": 100 - rank}
            for rank in range(1, 31)
        ]
        second = [{"login": "USER-1", "rank": 1, "estimated_commits": 100}]
        world = build_global_country({"A": {"top_developers": first}, "B": {"top_developers": second}})

        self.assertEqual(world["count"], 30)
        self.assertEqual(world["top_developers"][0]["login"], "USER-1")
        self.assertEqual(world["top_developers"][-1]["rank"], 30)
        self.assertEqual(world["top_developers"][-1]["login"], "user-30")

    def test_select_country_batch_prioritizes_failed_countries_for_retry(self):
        batch, next_country, cycle_completed = select_country_batch(
            next_country="Indonesia",
            batch_size=5,
            retry_countries=["Poland", "Bulgaria", "InvalidCountry"],
        )
        self.assertEqual(batch[:2], ["Poland", "Bulgaria"])
        self.assertEqual(len(batch), 5)
        self.assertEqual(len(set(batch)), 5)
        self.assertFalse(cycle_completed)
        self.assertNotIn(next_country, batch)

    def test_valid_github_username_accepts_legacy_trailing_hyphens_and_rejects_traversal(self):
        self.assertTrue(is_valid_github_username("rr-"))
        self.assertTrue(is_valid_github_username("v--"))
        self.assertTrue(is_valid_github_username("legacy_user"))
        self.assertFalse(is_valid_github_username("-leading"))
        self.assertFalse(is_valid_github_username("../etc"))
        self.assertFalse(is_valid_github_username(""))


if __name__ == "__main__":
    unittest.main()
