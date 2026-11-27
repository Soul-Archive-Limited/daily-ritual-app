import { Button, HStack, Rectangle, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  buttonStyle,
  clipShape,
  controlSize,
  containerBackground,
  font,
  foregroundStyle,
  frame,
  monospacedDigit,
  tint,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** What the app shares with the Water widget. Words come translated from the app. */
export type WaterProps = {
  ml: number;
  goal: number;
  /** "WATER" */
  title: string;
  /** "of 3 L" */
  of: string;
  /** "1.8 L to go" or "Goal reached" */
  left: string;
  /** The day these props are for, YYYY-MM-DD */
  day?: string;
  /** Glasses added on the widget that the app hasn't logged yet, as "w:day:ml;" entries */
  queue?: string;
  /** "+250 ml" */
  glass?: string;
};

/**
 * Water today as a bottle that fills, like the design. Tapping opens the app to log more. Copied into
 * the widget extension and run there on its own: only its arguments and the imports above.
 */
const WaterWidget = (props: WaterProps, env: WidgetEnvironment) => {
  'widget';
  const bg = containerBackground('background', 'widget');
  const open = widgetURL('dailyritual://');
  const share = props.goal ? Math.min(1, props.ml / props.goal) : 0;
  const litres = (props.ml / 1000).toFixed(1);
  const tall = env.widgetFamily === 'systemSmall' ? 120 : 112;
  const wide = env.widgetFamily === 'systemSmall' ? 40 : 48;
  const bottle = (
    <ZStack alignment="bottom" modifiers={[frame({ width: wide, height: tall }), clipShape('roundedRectangle', 14)]}>
      <Rectangle modifiers={[foregroundStyle('#EAF3FB')]} />
      <Rectangle
        modifiers={[
          foregroundStyle({ type: 'linearGradient', colors: ['#9CCBF5', '#5DA8E8'], startPoint: { x: 0, y: 0 }, endPoint: { x: 0, y: 1 } }),
          frame({ width: wide, height: Math.max(4, tall * share) }),
        ]}
      />
    </ZStack>
  );
  const words = (
    <VStack alignment="leading" spacing={2}>
      <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('secondary')]}>{props.title}</Text>
      <Text modifiers={[font({ size: 26, weight: 'semibold' }), monospacedDigit()]}>{litres}</Text>
      <Text modifiers={[font({ size: 14, weight: 'semibold' }), foregroundStyle('secondary')]}>{props.of}</Text>
      <Spacer />
      <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(share >= 1 ? '#3DB887' : '#4A95DB')]}>{props.left}</Text>
      {/* A glass from the widget (iOS 17+): the bottle fills at once, the app logs it when it next opens. */}
      <Button
        target="water"
        label={props.glass ?? '+250 ml'}
        modifiers={[buttonStyle('borderedProminent'), controlSize('small'), tint('#4A95DB')]}
        onPress={
          (() => ({
            ...props,
            ml: props.ml + 250,
            queue: `${props.queue ?? ''}w:${props.day ?? ''}:250;`,
          })) as unknown as () => void
        }
      />
    </VStack>
  );
  return (
    <HStack spacing={14} modifiers={[bg, open]}>
      {bottle}
      {words}
      <Spacer />
    </HStack>
  );
};

export default createWidget<WaterProps>('WaterWidget', WaterWidget, {
  ml: 0,
  goal: 3000,
  title: 'WATER',
  of: 'of 3 L',
  left: '',
  day: '',
  queue: '',
  glass: '+250 ml',
});
