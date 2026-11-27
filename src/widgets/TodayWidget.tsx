import { Button, Gauge, HStack, Image, ProgressView, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  containerBackground,
  controlSize,
  font,
  foregroundStyle,
  gaugeStyle,
  lineLimit,
  monospacedDigit,
  padding,
  strikethrough,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** What the app shares with the widget after every change (see useWidgetSync). */
export type TodayProps = {
  /** 0..1 */
  p: number;
  next: string;
  nextSlot: string;
  am: number;
  pm: number;
  health: number;
  /** Steps done / expected per routine, e.g. "4/9" */
  amText: string;
  pmText: string;
  healthText: string;
  /** The next few steps still to do, in order */
  left: string[];
  /** How many steps are still to do today */
  leftCount: number;
  waterMl: number;
  waterGoal: number;
  streak: number;
  rank: string;
  /** Shown instead of "next" when everything is done */
  done: boolean;
  /** The day these props are for, YYYY-MM-DD */
  day?: string;
  /** The next step's id, for the Done button ('' when there's nothing to tick) */
  nextId?: string;
  /**
   * Taps made on the widget that the app hasn't logged yet, as "t:day:id;" entries. The widget adds
   * to it when tapped (it can't reach the app's data); the app reads it, logs the ticks and clears it.
   */
  queue?: string;
  /** About how many minutes the next routine still takes */
  minutes?: number;
  /** Each routine for the list widget: name, "2/6", done, is it the next one */
  rows?: { name: string; count: string; done: boolean; next: boolean }[];
  /** Words in the app's language (the widget can't load the language tables). English when missing. */
  words?: {
    today: string;
    slots: [string, string, string];
    /** The next routine's name, e.g. "Morning" */
    slot: string;
    allDone: string;
    perfectDay: string;
    everyDone: string;
    everyDonePerfect: string;
    stillToDo: string;
    /** "Next: Face wash" */
    nextLine: string;
    /** "Steps left: 3" */
    stepsLeft: string;
    streak: string;
    water: string;
    /** "NEXT" */
    nextLabel?: string;
    /** "Night · 4 min" */
    nextLine2?: string;
    /** "Done" */
    doneBtn?: string;
  };
};

/**
 * The widget's layout. It is copied into the widget extension as source and run there on its own,
 * so it may only use its arguments and the UI components imported above: no constants or helpers
 * from outside this function.
 */
const TodayWidget = (props: TodayProps, env: WidgetEnvironment) => {
  'widget';
  const SAGE = '#3DB887';
  const INK = '#16141A';
  // The aura gradient, the one place colour means "progress".
  const AURA = { type: 'angularGradient' as const, colors: ['#FFB27A', '#EC6A9C', '#9B7BF2', '#FFB27A'], center: { x: 0.5, y: 0.5 } };
  const SLOT: Record<string, string> = { Morning: '#E0A552', Night: '#837EE6', Health: '#4FA3DC' };
  const pct = Math.round(props.p * 100);
  const bg = containerBackground('background', 'widget');
  const open = widgetURL('dailyritual://');
  const left = props.left ?? [];
  const litres = `${(props.waterMl / 1000).toFixed(1)} / ${(props.waterGoal / 1000).toFixed(1)} L`;
  const w = props.words ?? {
    today: 'Today',
    slots: ['Morning', 'Night', 'Health'],
    slot: props.nextSlot,
    allDone: 'All done',
    perfectDay: 'Perfect day',
    everyDone: 'Every step done',
    everyDonePerfect: 'Every step done. Perfect day.',
    stillToDo: 'Still to do',
    nextLine: `Next: ${props.next}`,
    stepsLeft: `${props.leftCount} steps left`,
    streak: 'Streak',
    water: 'Water',
  };

  // Lock Screen: a ring with today's percentage.
  if (env.widgetFamily === 'accessoryCircular')
    return (
      <Gauge value={props.p} modifiers={[gaugeStyle('circularCapacity'), open]} currentValueLabel={<Text>{pct}</Text>}>
        <Text>{w.today}</Text>
      </Gauge>
    );

  // Lock Screen, above the clock: one line.
  if (env.widgetFamily === 'accessoryInline')
    return (
      <Text modifiers={[open]}>
        {props.done ? `${pct}% · ${w.allDone}` : `${pct}% · ${props.next}`}
      </Text>
    );

  // Lock Screen: percentage, what's next and the three routines.
  if (env.widgetFamily === 'accessoryRectangular')
    return (
      <VStack alignment="leading" spacing={1} modifiers={[open]}>
        <Text modifiers={[font({ weight: 'semibold', size: 14 })]}>
          {props.done ? `${w.perfectDay} · ${pct}%` : `${pct}% · ${w.stepsLeft}`}
        </Text>
        <Text modifiers={[lineLimit(1), font({ size: 13 })]}>{props.done ? w.everyDone : w.nextLine}</Text>
        <Text modifiers={[lineLimit(1), font({ size: 12 }), monospacedDigit(), foregroundStyle('secondary')]}>
          AM {props.amText} · PM {props.pmText} · {props.healthText}
        </Text>
      </VStack>
    );

  // The percentage sits on top of the ring itself, so it always shows.
  const ring = (
    <ZStack>
      <Gauge value={props.p} modifiers={[gaugeStyle('circularCapacity'), tint(props.done ? SAGE : AURA)]}>
        <Text>{w.today}</Text>
      </Gauge>
      <Text modifiers={[font({ size: 14, weight: 'bold' }), monospacedDigit()]}>{`${pct}%`}</Text>
    </ZStack>
  );
  const nextLabel = (w.nextLabel ?? 'Next').toUpperCase();
  const nextLine2 = w.nextLine2 ?? (props.minutes ? `${w.slot} · ${props.minutes} min` : w.slot);

  const bars = (
    <VStack alignment="leading" spacing={7}>
      {(
        [
          ['Morning', w.slots[0], props.am, props.amText],
          ['Night', w.slots[1], props.pm, props.pmText],
          ['Health', w.slots[2], props.health, props.healthText],
        ] as const
      ).map(([name, label, v, t]) => (
        <VStack key={name} alignment="leading" spacing={3}>
          <HStack>
            <Text modifiers={[font({ size: 12, weight: 'semibold' })]}>{label}</Text>
            <Spacer />
            <Text modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle('secondary')]}>{t}</Text>
          </HStack>
          <ProgressView value={v} modifiers={[tint(SLOT[name])]} />
        </VStack>
      ))}
    </VStack>
  );

  const todo = (n: number) => (
    <VStack alignment="leading" spacing={4}>
      {props.done ? (
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(SAGE)]}>{w.everyDonePerfect}</Text>
      ) : (
        left.slice(0, n).map((x, i) => (
          <HStack key={`${i}${x}`} spacing={6}>
            <Text modifiers={[font({ size: 12 }), foregroundStyle('secondary')]}>○</Text>
            <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{x}</Text>
          </HStack>
        ))
      )}
      {!props.done && props.leftCount > n ? (
        <Text modifiers={[font({ size: 12 }), foregroundStyle('secondary')]}>+{props.leftCount - n}</Text>
      ) : null}
    </VStack>
  );

  // Tick the next step right here (iOS 17+). The widget shows it ticked at once and queues the tap;
  // the app logs it the next time it opens or is running.
  const canTick = !props.done && !!props.nextId;
  const tickButton = canTick ? (
    <Button
      target="tick"
      label={w.doneBtn ?? 'Done'}
      systemImage="checkmark"
      modifiers={[buttonStyle('borderedProminent'), controlSize('small'), tint(INK)]}
      onPress={
        (() => ({
          ...props,
          next: `✓ ${props.next}`,
          nextId: '',
          queue: `${props.queue ?? ''}t:${props.day ?? ''}:${props.nextId};`,
        })) as unknown as () => void
      }
    />
  ) : null;

  if (env.widgetFamily === 'systemLarge')
    return (
      <VStack alignment="leading" spacing={12} modifiers={[bg, open]}>
        <HStack spacing={14}>
          {ring}
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 17, weight: 'semibold' })]}>
              {props.done ? w.perfectDay : w.stepsLeft}
            </Text>
            <Text modifiers={[font({ size: 12 }), foregroundStyle('secondary')]}>
              {props.streak ? `${w.streak} ${props.streak} · ` : ''}
              {props.rank}
            </Text>
          </VStack>
          <Spacer />
        </HStack>
        {bars}
        <Text modifiers={[font({ size: 12, weight: 'semibold' }), foregroundStyle('secondary')]}>{w.stillToDo.toUpperCase()}</Text>
        {todo(6)}
        <Spacer />
        <Text modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle('secondary')]}>{`${w.water} ${litres}`}</Text>
      </VStack>
    );

  // Medium: the ring and today's routines as a list: done ones ticked, the next one in ink.
  if (env.widgetFamily === 'systemMedium')
    return (
      <HStack spacing={16} modifiers={[bg, open]}>
        <VStack alignment="leading" spacing={6}>
          {ring}
          <Spacer />
          <Text modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle('secondary')]}>
            {props.streak ? `${w.streak} ${props.streak}` : `${w.water} ${litres}`}
          </Text>
        </VStack>
        <VStack alignment="leading" spacing={8}>
          <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('secondary')]}>{w.today.toUpperCase()}</Text>
          {(props.rows ?? []).map((r) => (
            <HStack key={r.name} spacing={8}>
              <Image
                systemName={r.done ? 'checkmark.circle.fill' : 'circle'}
                modifiers={[foregroundStyle(r.done ? SAGE : r.next ? INK : '#C9C4D2'), font({ size: 18 })]}
              />
              <Text
                modifiers={[
                  font({ size: 14, weight: 'semibold' }),
                  lineLimit(1),
                  ...(r.done ? [strikethrough({ isActive: true, pattern: 'solid' }), foregroundStyle('secondary' as const)] : []),
                ]}>
                {r.name}
              </Text>
              <Spacer />
              <Text modifiers={[font({ size: 12 }), monospacedDigit(), foregroundStyle('secondary')]}>{r.count}</Text>
            </HStack>
          ))}
          <Spacer />
          {!props.done && props.next ? (
            <HStack spacing={8}>
              <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1)]}>{props.next}</Text>
              <Spacer />
              {tickButton}
            </HStack>
          ) : null}
        </VStack>
      </HStack>
    );

  // Small: the ring, then what's next, like the design.
  return (
    <VStack alignment="leading" spacing={6} modifiers={[bg, open]}>
      {ring}
      <Spacer />
      <Text modifiers={[font({ size: 11, weight: 'bold' }), foregroundStyle('secondary')]}>
        {props.done ? w.allDone.toUpperCase() : nextLabel}
      </Text>
      <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(2), padding({ bottom: 2 })]}>
        {props.done ? w.perfectDay : canTick ? props.next : nextLine2}
      </Text>
      {tickButton}
    </VStack>
  );
};

export default createWidget<TodayProps>('TodayWidget', TodayWidget, {
  p: 0,
  next: 'Open Daily Ritual',
  nextSlot: 'Morning',
  am: 0,
  pm: 0,
  health: 0,
  amText: '0/0',
  pmText: '0/0',
  healthText: '0/0',
  left: [],
  leftCount: 0,
  waterMl: 0,
  waterGoal: 3000,
  streak: 0,
  rank: 'Seed I',
  done: false,
});
