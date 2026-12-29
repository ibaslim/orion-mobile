import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

/**
 * For a tab that searches: while a search is open it takes the whole screen, as in the modules. The tab
 * dock leaves, and Android's back clears the search instead of leaving the tab.
 */
export function useFullScreenSearch(searching: boolean, clear: () => void) {
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ tabBarStyle: searching ? { display: 'none' } : undefined });
  }, [navigation, searching]);
  // Kept in a ref: adding the handler again at each render would put it before that of an open menu or
  // sheet, and back would clear the search under it.
  const clearRef = useRef(clear);
  useEffect(() => {
    clearRef.current = clear;
  });
  useFocusEffect(
    useCallback(() => {
      if (!searching) return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        clearRef.current();
        return true;
      });
      return () => back.remove();
    }, [searching]),
  );
}
