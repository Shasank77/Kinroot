import { Image } from 'react-native';

const PICTURES = {
  home: require('../../../assets/images/picture-home.png'),
  free: require('../../../assets/images/picture-free.png'),
  basket: require('../../../assets/images/picture-basket.png'),
  work: require('../../../assets/images/picture-work.png'),
};

interface PictureProps {
  name: keyof typeof PICTURES;
  width?: number;
}

/** A small drawing for a page with nothing on it yet. The words beside it say the same, so it isn't read out. */
export function Picture({ name, width = 200 }: PictureProps) {
  return <Image source={PICTURES[name]} aria-hidden accessible={false} resizeMode="contain" style={{ width, maxWidth: '100%', height: width / 2, alignSelf: 'center' }} />;
}
