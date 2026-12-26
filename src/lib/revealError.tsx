import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useReducer, useRef, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Platform, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollView, type ViewStyle } from 'react-native';

type ViewRef = ComponentRef<typeof View>;

/** Something on the page showing an error: where it is, and how to put the cursor in it. */
interface ErrorSpot {
  view: RefObject<ViewRef | null>;
  focus?: () => void;
}

interface ErrorSpots {
  add(spot: ErrorSpot): () => void;
  reveal(): void;
  /** Scrolls a part of the page to the top. */
  show(view: ViewRef): void;
}

const ErrorSpotsContext = createContext<ErrorSpots | null>(null);

/** Space left above a field that was scrolled to. */
const GAP = 16;

/** A part that was scrolled to isn't a control, so it needs no outline. */
const NO_OUTLINE = { outlineStyle: 'none' } as unknown as ViewStyle;

const windowTop = (view: ViewRef) =>
  new Promise<{ view: ViewRef; top: number; height: number }>((resolve) =>
    view.measureInWindow((_x, top, _width, height) => resolve({ view, top, height })),
  );

/** Lets a scrolling page bring its first error into view. Spread `scrollProps` on the ScrollView. */
export function useErrorSpots() {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const frame = useRef<ViewRef>(null);
  const offset = useRef(0);
  const spots = useRef(new Set<ErrorSpot>());

  const value = useMemo<ErrorSpots>(
    () => ({
      add(spot) {
        spots.current.add(spot);
        return () => spots.current.delete(spot);
      },
      async reveal() {
        if (!frame.current) return;
        const shown = [...spots.current].flatMap((spot) => (spot.view.current ? [{ spot, view: spot.view.current }] : []));
        const page = await windowTop(frame.current);
        const placed = await Promise.all(shown.map(async ({ spot, view }) => ({ spot, ...(await windowTop(view)) })));
        const first = placed.sort((a, b) => a.top - b.top)[0];
        if (!first) return;
        const above = first.top < page.top;
        const below = first.top + first.height > page.top + page.height;
        if (above || below) {
          scroll.current?.scrollTo({
            y: Math.max(0, offset.current + first.top - page.top - GAP),
            // A browser stops a smooth scroll when the field takes the focus.
            animated: Platform.OS !== 'web',
          });
        }
        first.spot.focus?.();
      },
      async show(view) {
        if (!frame.current) return;
        const [page, part] = await Promise.all([windowTop(frame.current), windowTop(view)]);
        scroll.current?.scrollTo({ y: Math.max(0, offset.current + part.top - page.top - GAP), animated: Platform.OS !== 'web' });
        // The next Tab on a computer carries on from there.
        if (Platform.OS === 'web') (view as unknown as HTMLElement).focus({ preventScroll: true });
      },
    }),
    [],
  );

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    offset.current = event.nativeEvent.contentOffset.y;
  }, []);

  return { value, frame, scrollProps: { ref: scroll, onScroll, scrollEventThrottle: 16 } };
}

export function ErrorSpotsProvider({ value, children }: { value: ErrorSpots; children: ReactNode }) {
  return <ErrorSpotsContext value={value}>{children}</ErrorSpotsContext>;
}

/** Marks `view` as a place with an error while `active` is true. */
export function useErrorSpot(view: RefObject<ViewRef | null>, active: boolean, focus?: () => void) {
  const spots = use(ErrorSpotsContext);
  const latestFocus = useRef(focus);
  useLayoutEffect(() => {
    latestFocus.current = focus;
  });
  useEffect(() => {
    if (!active || !spots) return;
    return spots.add({ view, focus: () => latestFocus.current?.() });
  }, [active, spots, view]);
}

/** For something inside a Screen that leads further down the same page: call the result with the PageSection to go to. */
export function useShowSection(): (section: SectionRef) => void {
  const spots = use(ErrorSpotsContext);
  return useCallback(
    (section) => {
      if (section.current) spots?.show(section.current);
    },
    [spots],
  );
}

export type SectionRef = RefObject<ViewRef | null>;

export const useSectionRef = (): SectionRef => useRef<ViewRef>(null);

/** A part of a page that something else on it leads to. */
export function PageSection({ ref, style, children }: { ref: SectionRef; style?: ViewStyle; children: ReactNode }) {
  return (
    <View ref={ref} {...(Platform.OS === 'web' ? { tabIndex: -1 as const } : null)} style={[style, Platform.OS === 'web' ? NO_OUTLINE : null]}>
      {children}
    </View>
  );
}

/** For forms: call the result after setting the errors, and the page moves to the first one. */
export function useRevealError(): () => void {
  const spots = use(ErrorSpotsContext);
  const [asked, ask] = useReducer((n: number) => n + 1, 0);
  // Waits for the errors to be on the page. Effects run in the fields before they run here.
  useEffect(() => {
    if (asked > 0) spots?.reveal();
  }, [asked, spots]);
  return ask;
}
