import type { ComponentRef, Ref } from 'react';
import { Pressable as NativePressable, type PressableProps } from 'react-native';

interface PressProps extends PressableProps {
  ref?: Ref<ComponentRef<typeof NativePressable>>;
}

/**
 * Anything people can tap. Use this one instead of React Native's, which shows nothing under a finger.
 * With a mouse, +html.tsx also shades what the pointer is on.
 */
export function Pressable({ style, ...rest }: PressProps) {
  return <NativePressable {...rest} style={(state) => [typeof style === 'function' ? style(state) : style, state.pressed ? { opacity: 0.6 } : null]} />;
}
