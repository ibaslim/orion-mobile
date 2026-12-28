import { useFocusEffect, useNavigation } from 'expo-router';
import { useEffect } from 'react';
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
  useFocusEffect(() => {
    if (!searching) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      clear();
      return true;
    });
    return () => back.remove();
  });
}
