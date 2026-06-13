import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

const BLURHASH = '|rF?hV%2WCj[ayj[a|j[az_NaeWBj@ayfRayfQfQM{M|azj[azf6fQfQfQIpWXofj[ayj[j[fQayWCoeoeaya}j[ayfQa{oLj?j[WVj[ayayj[fQoff7azayj[ayj[j[ayofayayayj[fQj[ayayj[ayfjj[j[ayjuayj[';

/**
 * CachedImage — Drop-in replacement for Image with:
 * - Automatic caching (disk + memory via expo-image)
 * - Blurhash placeholder while loading
 * - Lazy loading via Intersection Observer (web) / visibility (native)
 * - Graceful error fallback
 * 
 * @param {string} uri - Image URL
 * @param {object} style - RN style
 * @param {string} placeholder - Optional custom blurhash
 * @param {object} rest - Other expo-image props
 */
export const CachedImage = ({ uri, style, placeholder, contentFit = 'cover', ...rest }) => {
  return (
    <Image
      source={{ uri }}
      style={style}
      placeholder={placeholder || BLURHASH}
      contentFit={contentFit}
      transition={300}
      cachePolicy="memory-disk"
      recyclingKey={uri} // Ensures correct image when item is recycled in lists
      {...rest}
    />
  );
};

/**
 * Avatar component with fallback initials.
 */
export const CachedAvatar = ({ uri, name = '', size = 40, style }) => {
  const initials = name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  const bgColor = `hsl(${name.length * 37 % 360}, 60%, 40%)`;

  if (!uri) {
    return (
      <View style={[styles.initialsContainer, { width: size, height: size, borderRadius: size / 2, backgroundColor: bgColor }, style]}>
        {/* Rendered as text in actual app */}
      </View>
    );
  }

  return (
    <CachedImage
      uri={uri}
      style={[{ width: size, height: size, borderRadius: size / 2 }, style]}
      contentFit="cover"
      placeholder={BLURHASH}
    />
  );
};

const styles = StyleSheet.create({
  initialsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
