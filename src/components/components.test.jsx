import React, { useRef, useState } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { I18nProvider } from '../i18n/I18nContext';
import { useDismiss } from '../utils/useDismiss';
import CountryAnalytics from './CountryAnalytics';
import CountrySelector from './CountrySelector';
import DeveloperCompareModal from './DeveloperCompareModal';
import App from '../App';

const renderWithI18n = (ui, lang = 'en') => render(<I18nProvider initialLang={lang}>{ui}</I18nProvider>);

function DismissHarness({ onDismiss }) {
  const ref = useRef(null);
  const [open] = useState(true);
  useDismiss(ref, open, onDismiss);
  return (
    <div>
      <div ref={ref}><button>inside</button></div>
      <p>outside</p>
    </div>
  );
}

describe('useDismiss', () => {
  it('dismisses on outside pointerdown (touch) but not inside', () => {
    const onDismiss = vi.fn();
    render(<DismissHarness onDismiss={onDismiss} />);

    fireEvent.pointerDown(screen.getByText('inside'));
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.pointerDown(screen.getByText('outside'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('dismisses on Escape', () => {
    const onDismiss = vi.fn();
    render(<DismissHarness onDismiss={onDismiss} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('CountrySelector', () => {
  const open = () => fireEvent.click(screen.getByRole('button', { name: /Colombia \(CO\)/ }));

  it('closes when tapping outside', () => {
    renderWithI18n(
      <div>
        <CountrySelector selectedCountry="Colombia" onSelectCountry={() => {}} />
        <p>elsewhere</p>
      </div>
    );
    open();
    expect(screen.getByRole('listbox')).toBeTruthy();

    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('lists countries of the Asia & Oceania region and Africa', () => {
    renderWithI18n(<CountrySelector selectedCountry="Colombia" onSelectCountry={() => {}} />);
    open();

    fireEvent.click(screen.getByRole('button', { name: 'Asia & Oceania' }));
    expect(within(screen.getByRole('listbox')).getByText('Japan')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Africa' }));
    expect(within(screen.getByRole('listbox')).getByText('Kenya')).toBeTruthy();
  });

  it('finds countries by Spanish name without accents and selects with Enter', () => {
    const onSelect = vi.fn();
    renderWithI18n(<CountrySelector selectedCountry="Colombia" onSelectCountry={onSelect} />);
    open();

    const input = screen.getByRole('searchbox', { name: 'Search countries' });
    fireEvent.change(input, { target: { value: 'espAña' } });
    expect(within(screen.getByRole('listbox')).getByText('Spain')).toBeTruthy();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledWith('Spain');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('moves focus with arrow keys', () => {
    renderWithI18n(<CountrySelector selectedCountry="Colombia" onSelectCountry={() => {}} />);
    open();
    const input = screen.getByRole('searchbox', { name: 'Search countries' });
    input.focus();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(document.activeElement.getAttribute('role')).toBe('option');
  });
});

describe('Contribution metrics', () => {
  const alice = { login: 'alice', live_contributions: 0, estimated_commits: 15 };
  const bob = { login: 'bob', live_contributions: 0, estimated_commits: 20 };

  it('keeps annual contributions separate in the country totals', () => {
    renderWithI18n(<CountryAnalytics developers={[alice, bob]} />);

    const totals = screen.getByText('Total Contributions').parentElement.parentElement;
    expect(within(totals).getByText('0')).toBeTruthy();
    expect(screen.getByText('35')).toBeTruthy();
    expect(screen.getByText('Public commits in the last year')).toBeTruthy();
  });

  it('leaves the comparison bar empty when both contribution counts are zero', () => {
    renderWithI18n(<DeveloperCompareModal devA={alice} devB={bob} onClose={() => {}} />);

    const row = screen.getByText('Contributions (Last Year)').parentElement.parentElement.parentElement;
    expect(within(row).getAllByText('0')).toHaveLength(2);
    expect([...row.querySelectorAll('[style]')].map((bar) => bar.style.width)).toEqual(['0%', '0%']);
  });
});

const dataset = {
  last_updated: new Date().toISOString(),
  countries: {
    Colombia: {
      code: 'Colombia',
      name: 'Colombia',
      iso: 'CO',
      top_developers: [
        { rank: 1, login: 'alice', name: 'Alice Núñez', languages: ['Python'], live_contributions: 1200, estimated_commits: 900, stars_received: 5, followers: 10, public_repos: 3, country: 'Colombia' },
        { rank: 2, login: 'bob', name: 'Bob', languages: ['Go'], live_contributions: 800, estimated_commits: 700, stars_received: 2, followers: 4, public_repos: 8, country: 'Colombia' }
      ]
    },
    Spain: {
      code: 'Spain',
      name: 'Spain',
      iso: 'ES',
      top_developers: [
        { rank: 4, login: 'alice', name: 'Alice Spain', languages: ['Rust'], live_contributions: 2400, estimated_commits: 1800, stars_received: 25, followers: 40, public_repos: 12, country: 'Spain' }
      ]
    }
  }
};

describe('App', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => dataset });
  });

  it('loads the dataset, filters by accent-insensitive search and switches language', async () => {
    renderWithI18n(<App />);

    expect(await screen.findByText('Alice Núñez')).toBeTruthy();
    expect(screen.getByText('Bob')).toBeTruthy();
    expect(globalThis.fetch).toHaveBeenCalledWith('./data/committers.json', expect.objectContaining({ cache: 'no-cache' }));

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search developers' }), { target: { value: 'nunez' } });
    await waitFor(() => expect(screen.queryByText('Bob')).toBeNull());
    expect(screen.getByText('Alice Núñez')).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: 'es' })[0]);
    expect(screen.getByText('1 de 2 perfiles')).toBeTruthy();
    expect(document.documentElement.lang).toBe('es');
  });

  it('explains rank gaps when filtering and restores the full country ranking', async () => {
    const country = dataset.countries.Colombia;
    const [alice, bob] = country.top_developers;
    const rankedDevelopers = [
      { ...alice, bio: 'Maintains the project' },
      bob,
      { ...bob, rank: 3, login: 'cara', name: 'Cara' },
      { ...bob, rank: 4, login: 'dan', name: 'Dan' },
      { ...bob, rank: 5, login: 'eva', name: 'Eva', bio: 'Reviews the code' }
    ];
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ...dataset, countries: { ...dataset.countries, Colombia: { ...country, top_developers: rankedDevelopers } } })
    });
    window.history.replaceState({}, '', '/?search=the&sort=stars');
    renderWithI18n(<App />);

    expect(await screen.findByText('2 of 5 profiles')).toBeTruthy();
    expect(screen.getByText('The numbers show each profile’s original rank.')).toBeTruthy();
    expect(screen.getByText('#1')).toBeTruthy();
    expect(screen.getByText('#5')).toBeTruthy();
    expect(screen.queryByText('#2')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Reset View' }));

    expect(await screen.findByText('5 of 5 profiles')).toBeTruthy();
    expect(screen.getByText('#2')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Leaderboard: Colombia' })).toBeTruthy();
    expect(window.location.search).toBe('');
  });

  it('shows the error state and retries', async () => {
    globalThis.fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue({ ok: true, json: async () => dataset });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderWithI18n(<App />);

    expect(await screen.findByText('Unable to load rankings')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Alice Núñez')).toBeTruthy();
  });

  it('opens the developer dialog and closes it with Escape', async () => {
    renderWithI18n(<App />);
    await screen.findByText('Alice Núñez');

    const profile = screen.getByRole('link', { name: /View statistics for Alice/ });
    expect(new URL(profile.href).pathname).toBe('/share/alice/');
    fireEvent.click(profile);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(document.documentElement.classList.contains('dialog-open')).toBe(true);

    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.documentElement.classList.contains('dialog-open')).toBe(false);
  });

  it('preserves ?country and ?dev deep-links under StrictMode and selects the requested country entry', async () => {
    window.history.replaceState({}, '', '/?country=Spain&dev=alice');
    render(
      <React.StrictMode>
        <I18nProvider initialLang="en">
          <App />
        </I18nProvider>
      </React.StrictMode>
    );

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Alice Spain')).toBeTruthy();
    expect(window.location.search).toContain('country=Spain');
    expect(window.location.search).toContain('dev=alice');
  });
});
