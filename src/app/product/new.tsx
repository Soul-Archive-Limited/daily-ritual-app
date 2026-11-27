import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, TextInput } from 'react-native';

import { aiErrorText, placeProduct, useOnDeviceAI, type ProductGuess } from '@/ai/coach';
import { ProductMatches } from '@/components/shelf/ProductMatches';
import { ProductSearch } from '@/components/shelf/ProductSearch';
import { SheetDone } from '@/components/SheetDone';
import { Button, Card, T } from '@/components/ui';
import { ClashNote } from '@/components/ClashNote';
import { guessPlacement } from '@/data/guess';
import { clashesFor } from '@/logic/clash';
import { slug } from '@/logic/shelf';
import { saveProductPhotoFromUrl } from '@/shelf/photos';
import { useStore } from '@/data/store';
import type { FoundProduct } from '@/products/search';
import { lookupBarcode, type ProductDetail } from '@/products/lookup';
import { bestPhoto } from '@/products/search';
import { IngredientCard } from '@/components/shelf/IngredientCard';
import { colors, font, minTouch, radius, SLOTS } from '@/theme/tokens';
import { SheetBody } from '@/components/SheetBody';
import { tr } from '@/i18n';

const WHEN: Record<ProductGuess['when'], string> = {
  every: 'every day',
  shampoo: 'on wash days',
  exfoliate: 'on exfoliation days',
  optional: 'only when needed',
};

/** Add a product: to the bag only, or (with an on-device suggestion) as a new step. */
export default function NewProduct() {
  const s = useStore();
  const ai = useOnDeviceAI();
  const params = useLocalSearchParams<{ name?: string; code?: string }>();
  const [name, setName] = useState(params.name ?? '');
  const [guess, setGuess] = useState<ProductGuess | null>(null);
  // Where the suggestion came from: Apple Intelligence, or the name alone.
  const [byAI, setByAI] = useState(false);
  const [picked, setPicked] = useState<FoundProduct | null>(null);
  const [busy, setBusy] = useState(false);
  // Ingredients and category for the picked or scanned product, looked up by its barcode.
  const [detail, setDetail] = useState<ProductDetail | null>(null);
  const code = picked?.code && /^\d{8,14}$/.test(picked.code) ? picked.code : params.code;
  useEffect(() => {
    if (!code) return;
    const ac = new AbortController();
    void lookupBarcode(code, ac.signal).then((d) => {
      if (!d || ac.signal.aborted) return;
      setDetail(d);
      // A scanned product arrives with only its name; take the rest from the lookup.
      if (params.code === d.code) {
        setPicked((p) => p ?? d);
        setGuess((g) => g ?? guessPlacement(d.name));
      }
    });
    return () => ac.abort();
  }, [code, params.code]);
  if (!s) return null;

  // Barcode, ingredients and category go with the product to the shelf.
  const keepDetail = (id: string) => {
    if (detail)
      s.saveShelf(id, {
        code: detail.code,
        ingredients: detail.ingredients || undefined,
        category: detail.category || undefined,
      });
  };

  // A product picked from search keeps its photo, cut out onto a transparent background.
  const keepPhoto = (id: string) => {
    if (!picked) return;
    const small = picked.imageLarge;
    // A shop's studio photo as is (with its buy link); else the full-size open-data front photo when
    // there's a good one, else the list's 400 px one.
    if (picked.link) s.saveShelf(id, { shop: picked.shop, buy: picked.link, buyCountries: picked.linkCountries });
    void (picked.link ? Promise.resolve(small) : bestPhoto(picked.code))
      .then((big) => big ?? small)
      .then((url) => (url ? saveProductPhotoFromUrl(id, url) : null))
      .then((out) => {
        if (out && !s.shelf[id]?.photo) s.saveShelf(id, { photo: out.name, photoCut: out.cut });
      });
  };

  const addToBag = () => {
    const id = s.addBagProduct(name);
    if (!id) return;
    keepPhoto(id);
    keepDetail(id);
    router.replace({ pathname: '/product/[id]', params: { id } });
  };

  const pick = (p: FoundProduct) => {
    setName(p.name);
    setPicked(p);
    setGuess(guessPlacement(p.name));
    setByAI(false);
  };

  const suggest = async () => {
    // Without Apple Intelligence, a suggestion from the product's name.
    if (!ai) {
      const g = guessPlacement(name);
      setGuess(g);
      setByAI(false);
      if (!g) s.showToast(tr('Not sure where that goes. Add it to your bag, or add it to a step on Routine.'));
      return;
    }
    setBusy(true);
    setGuess(null);
    setByAI(true);
    try {
      const g = await placeProduct(name, s.steps.map((x) => `${x.name} (${x.slot})`).join(', '));
      if (g) setGuess(g);
      else s.showToast(tr('No suggestion for that one. Add it to your bag instead.'));
    } catch (e) {
      const msg = aiErrorText(e);
      if (msg) s.showToast(msg);
    } finally {
      setBusy(false);
    }
  };

  const addAsStep = () => {
    if (!guess) return;
    const id = s.addStep(guess.slot);
    s.updateStep(id, { name: guess.step, product: name.trim(), note: guess.tip, on: guess.when });
    keepPhoto(slug(name.trim()));
    keepDetail(slug(name.trim()));
    router.replace({ pathname: '/step/[id]', params: { id } });
  };

  const slotName = guess ? SLOTS.find((z) => z.id === guess.slot)?.name : '';

  return (
    <SheetBody short style={{ gap: 12 }}>
      <SheetDone label={tr('Cancel')} />
      <Button
        label={tr('Scan the barcode')}
        icon="barcode.viewfinder"
        kind="line"
        onPress={() => router.replace('/product/scan')}
      />
      <T variant="sub">
        {tr('Or type the brand and name as it says on the bottle, for example “CeraVe Moisturising Cream”.')}
      </T>
      <TextInput
        value={name}
        onChangeText={(v) => {
          setName(v);
          setGuess(null);
          setPicked(null);
          setDetail(null);
        }}
        placeholder={tr('Brand and name')}
        placeholderTextColor={colors.dim}
        autoFocus={!params.code}
        returnKeyType="done"
        onSubmitEditing={ai ? suggest : addToBag}
        style={styles.input}
        autoCorrect={false}
        spellCheck={false}
        autoCapitalize="words"
        accessibilityLabel={tr('Product name')}
      />
      {/* Same bottle already on the shelf? Show it with its photo, so it isn't added twice. */}
      <ProductMatches
        query={name}
        title={tr('Already on your shelf')}
        action={tr('Open')}
        onPick={(x) => router.replace({ pathname: '/product/[id]', params: { id: x.p.id } })}
      />
      {picked ? (
        <T variant="sub">
          {tr('Picked: {tr} {v}', { tr: tr(picked.name), v: picked.quantity ? ` · ${picked.quantity}` : '' })}
        </T>
      ) : (
        <ProductSearch query={name} onPick={pick} />
      )}
      {detail?.ingredients ? <IngredientCard text={detail.ingredients} name={name} /> : null}
      {guess ? (
        <Card style={{ gap: 8 }}>
          <T variant="label">
            {tr('{v} · check it before adding', {
              v: byAI ? 'Suggested by Apple Intelligence' : 'Suggested from the name',
            })}
          </T>
          <T variant="h2">
            {guess.step} · {slotName}, {WHEN[guess.when]}
          </T>
          {guess.tip ? <T variant="sub">{guess.tip}</T> : null}
          <ClashNote
            clashes={clashesFor({ slot: guess.slot, on: guess.when, name: guess.step, product: name }, s.steps, {
              exfoliateFollowsWash: !s.config.exfoliateMode,
            })}
          />
          <Button label={tr('Add as a step')} onPress={addAsStep} />
        </Card>
      ) : null}
      {busy ? <ActivityIndicator color={colors.sage} /> : null}
      {!guess ? (
        <Button label={tr('Suggest where it fits')} icon="sparkles" disabled={!name.trim() || busy} onPress={suggest} />
      ) : null}
      <Button label={tr('Just add to my bag')} kind="line" disabled={!name.trim()} onPress={addToBag} />
      <T variant="label">
        {tr(
          'In your bag, it shows on the Shelf with a battery that you set by hand. As a step, it empties a little every time you tick it.',
        )}
      </T>
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: minTouch + 4,
    paddingHorizontal: 14,
    borderRadius: radius.small,
    backgroundColor: colors.fill,
    color: colors.text,
    ...font.regular,
    fontSize: 17,
  },
});
