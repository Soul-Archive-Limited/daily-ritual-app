import { Button, Gauge, HStack, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  font,
  foregroundStyle,
  gaugeStyle,
  lineLimit,
  monospacedDigit,
  opacity,
  padding,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

/** What the guided routine shares with its Live Activity. Words come translated from the app. */
export type RoutineActivityProps = {
  /** "Night" */
  slot: string;
  /** The routine's colour */
  color: string;
  /** The step being done now */
  step: string;
  product: string;
  /** 1-based */
  index: number;
  total: number;
  /** "2 of 5" */
  count: string;
  /** Timer running: ms when it started and when it ends */
  startsAt: number | null;
  endsAt: number | null;
  /** Timer paused or not started: what's left, e.g. "1:40"; empty when the step has no timer */
  left: string;
  /** "Next: Face wash", or empty on the last step */
  next: string;
  /** Button label: "Done" */
  done: string;
  /** Every step of the routine done */
  finished: boolean;
  /** "Night done" */
  finishedText: string;
};

/**
 * Lock Screen and Dynamic Island while a guided routine is open: the step, a live countdown when it
 * has one, and Done, which ticks the step in the app. Copied into the widget extension and run there
 * on its own, so it may only use its arguments and the components imported above.
 */
const RoutineActivity = (props: RoutineActivityProps, env: LiveActivityEnvironment) => {
  'widget';
  const timing = !!props.startsAt && !!props.endsAt && !props.finished;
  const share = props.total ? Math.min(1, (props.index - (props.finished ? 0 : 1)) / props.total) : 0;
  // Stale (the app hasn't updated it for a while): fade the content a little.
  const dim = env.isStale ? 0.55 : 1;

  const clock = timing ? (
    <Text
      timerInterval={{ lower: new Date(props.startsAt as number), upper: new Date(props.endsAt as number) }}
      countsDown
      modifiers={[monospacedDigit(), font({ size: 15, weight: 'semibold' })]}
    />
  ) : (
    <Text modifiers={[monospacedDigit(), font({ size: 15, weight: 'semibold' })]}>{props.left}</Text>
  );

  const ring = (
    <Gauge value={share} modifiers={[gaugeStyle('circularCapacity'), tint(props.color)]}>
      <Text>{props.count}</Text>
    </Gauge>
  );

  const done = props.finished ? null : (
    <Button target="done" label={props.done} systemImage="checkmark" modifiers={[buttonStyle('borderedProminent'), tint('#16141A')]} />
  );

  return {
    banner: (
      <VStack alignment="leading" spacing={8} modifiers={[padding({ all: 16 }), opacity(dim)]}>
        <HStack spacing={12}>
          <VStack alignment="leading" spacing={2}>
            <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(props.color)]}>
              {props.finished ? props.finishedText : `${props.slot} · ${props.count}`}
            </Text>
            <Text modifiers={[font({ size: 20, weight: 'semibold' }), lineLimit(1)]}>
              {props.finished ? props.slot : props.step}
            </Text>
            {props.product ? (
              <Text modifiers={[font({ size: 13 }), foregroundStyle('secondary'), lineLimit(1)]}>{props.product}</Text>
            ) : null}
          </VStack>
          <Spacer />
          {props.left || timing ? clock : ring}
        </HStack>
        <HStack spacing={10}>
          <Text modifiers={[font({ size: 13 }), foregroundStyle('secondary'), lineLimit(1)]}>{props.next}</Text>
          <Spacer />
          {done}
        </HStack>
      </VStack>
    ),
    compactLeading: <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(props.color)]}>{props.count}</Text>,
    compactTrailing: props.left || timing ? clock : <Text modifiers={[lineLimit(1), font({ size: 13 })]}>{props.step}</Text>,
    minimal: ring,
    expandedLeading: (
      <Text modifiers={[font({ size: 14, weight: 'bold' }), foregroundStyle(props.color), padding({ leading: 6 })]}>
        {props.slot}
      </Text>
    ),
    expandedTrailing: props.left || timing ? clock : <Text modifiers={[font({ size: 14 })]}>{props.count}</Text>,
    expandedBottom: (
      <HStack spacing={10} modifiers={[padding({ horizontal: 6 })]}>
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 18, weight: 'semibold' }), lineLimit(1)]}>
            {props.finished ? props.finishedText : props.step}
          </Text>
          <Text modifiers={[font({ size: 12 }), foregroundStyle('secondary'), lineLimit(1)]}>{props.next}</Text>
        </VStack>
        <Spacer />
        {done}
      </HStack>
    ),
    bannerSmall: (
      <HStack modifiers={[padding({ all: 8 })]}>
        <Text modifiers={[font({ size: 13, weight: 'semibold' }), lineLimit(1)]}>
          {props.finished ? props.finishedText : `${props.count} · ${props.step}`}
        </Text>
        <Spacer />
        {timing ? clock : null}
      </HStack>
    ),
  };
};

export default createLiveActivity<RoutineActivityProps>('RoutineActivity', RoutineActivity);
