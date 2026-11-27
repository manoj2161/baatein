import { Image, type ImageStyle, type StyleProp } from 'react-native';

import { useAppTheme } from '@/context/ThemeContext';

const logoBlack = require('../../assets/images/logo-black.png');
const logoWhite = require('../../assets/images/logo-white.png');

// width / height of the wordmark image
const ASPECT_RATIO = 1000 / 206;

type Props = {
  /** Height in dp; width follows the logo's proportions. */
  height?: number;
  style?: StyleProp<ImageStyle>;
};

// Black logo on the light theme, white logo on the dark theme.
export default function ThemeLogo({ height = 28, style }: Props) {
  const { isDark } = useAppTheme();

  return (
    <Image
      source={isDark ? logoWhite : logoBlack}
      style={[{ height, width: height * ASPECT_RATIO }, style]}
      resizeMode="contain"
      accessibilityLabel="Baatein"
    />
  );
}
