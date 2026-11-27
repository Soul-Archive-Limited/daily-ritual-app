// Shops people can buy from (Amazon's store for their country, regional shops), with our affiliate tags.
// The list is the same for everyone and comes from our server; the phone picks by its own region setting,
// so nothing about the person is sent. Links carry only our tag, never anything about the person.
import { getLocales } from 'expo-localization';
import { useEffect, useState } from 'react';

import { PRODUCTS_URL } from './search';

export type Shop = { id: string; name: string; countries: string[]; search: string };

let cached: Shop[] | null = null;
let loading: Promise<Shop[]> | null = null;

/** The shop list, fetched once per launch (empty when offline or before any tags are set). */
export function loadShops(): Promise<Shop[]> {
  if (cached) return Promise.resolve(cached);
  loading ??= fetch(PRODUCTS_URL.replace(/\/search$/, '/shops'))
    .then((r) => (r.ok ? (r.json() as Promise<{ shops?: Shop[] }>) : { shops: [] }))
    .then((j) => (cached = (j.shops ?? []).filter((s) => s.search?.startsWith('https://') && s.search.includes('{q}'))))
    .catch(() => {
      loading = null;
      return [] as Shop[];
    });
  return loading;
}

export function useShops() {
  const [list, setList] = useState<Shop[]>(cached ?? []);
  useEffect(() => {
    let live = true;
    void loadShops().then((l) => live && setList(l));
    return () => {
      live = false;
    };
  }, []);
  return list;
}

/** The country from the phone's region setting (not its location). */
export const homeCountry = () => (getLocales()[0]?.regionCode ?? '').toUpperCase();
