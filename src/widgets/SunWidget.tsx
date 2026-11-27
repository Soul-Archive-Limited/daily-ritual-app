import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, lineLimit, monospacedDigit, widgetURL } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

/** What the app shares with the Sun widget. Words come translated from the app. */
export type SunProps = {
  /** Peak UV today, or -1 before the first look-up (the widget can't be given empty values) */
  uv: number;
  /** "High UV · Lviv" */
  line: string;
  /** "Strong sun 11:20–15:40" or "Low UV today" */
  advice: string;
  /** Shown before there's any sun data */
  empty: string;
};

/**
 * Today's UV on the warm peach card from the design, with when the sun is strong. Copied into the
 * widget extension and run there on its own: only its arguments and the imports above.
 */
const SunWidget = (props: SunProps, env: WidgetEnvironment) => {
  'widget';
  const peach = containerBackground(
    { type: 'linearGradient', colors: ['#FFE3D0', '#FFC9B0'], startPoint: { x: 0, y: 0 }, endPoint: { x: 1, y: 1 } },
    'widget',
  );
  const open = widgetURL('dailyritual://');
  const ink = '#16141A';
  const brown = '#8A4216';
  if (env.widgetFamily === 'accessoryCircular')
    return (
      <VStack modifiers={[open]}>
        <Image systemName="sun.max.fill" />
        <Text modifiers={[font({ size: 18, weight: 'bold' }), monospacedDigit()]}>{props.uv < 0 ? '–' : Math.round(props.uv)}</Text>
      </VStack>
    );
  return (
    <VStack alignment="leading" spacing={4} modifiers={[peach, open]}>
      <HStack alignment="top">
        <Text modifiers={[font({ size: 42, weight: 'semibold' }), monospacedDigit(), foregroundStyle(ink)]}>
          {props.uv < 0 ? '–' : `${Math.round(props.uv)}`}
        </Text>
        <Spacer />
        <Image systemName="sun.max.fill" modifiers={[foregroundStyle('#F08A3C'), font({ size: 22 })]} />
      </HStack>
      <Spacer />
      <Text modifiers={[font({ size: 13, weight: 'bold' }), foregroundStyle(brown), lineLimit(1)]}>
        {props.uv < 0 ? props.empty : props.line}
      </Text>
      <Text modifiers={[font({ size: 15, weight: 'bold' }), foregroundStyle(ink), lineLimit(2)]}>{props.advice}</Text>
    </VStack>
  );
};

export default createWidget<SunProps>('SunWidget', SunWidget, {
  uv: -1,
  line: '',
  advice: '',
  empty: 'Open Daily Ritual',
});
