import { Image } from 'react-native';
export const Logo = ({ size = 28 }: { size?: number }) => (
  <Image source={require('../../assets/logo.png')} style={{ width: size * 0.93, height: size }} resizeMode="contain" />
);
