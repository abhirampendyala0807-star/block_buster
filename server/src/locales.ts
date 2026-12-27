import fs from 'node:fs';
import path from 'node:path';
import { allFakers, type Faker } from '@faker-js/faker';
import type { LocaleConfig, LocaleSummary } from '../../shared/types.js';

let cache: Map<string, LocaleConfig> | null = null;

function loadLocales(): Map<string, LocaleConfig> {
  if (cache) return cache;
  const dir = path.resolve(process.cwd(), 'server/locales');
  cache = new Map(
    fs.readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => {
        const cfg = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')) as LocaleConfig;
        return [cfg.code, cfg] as const;
      })
  );
  return cache;
}

export function getLocale(code: string): LocaleConfig {
  const map = loadLocales();
  const found = map.get(code) ?? map.values().next().value;
  if (!found) throw new Error('No locale JSON files found in server/locales');
  return found;
}

export function listLocaleSummaries(): LocaleSummary[] {
  return Array.from(loadLocales().values(), ({ code, name, ui }) => ({ code, name, ui }));
}

export function getFakerForLocale(locale: LocaleConfig): Faker {
  return allFakers[locale.fakerLocale as keyof typeof allFakers] ?? allFakers.en;
}
