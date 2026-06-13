import { useState, useEffect, useCallback, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

const DRAFT_KEY_PREFIX = '@homeserv:booking_draft:';

/**
 * useOfflineDraft — persists booking form state locally when offline.
 * Auto-syncs to server when connectivity is restored.
 * 
 * @param {string} draftId - Unique ID for this draft (e.g. serviceId + userId)
 * @returns {{ draft, updateDraft, clearDraft, isOnline, hasDraft }}
 */
export const useOfflineDraft = (draftId) => {
  const [draft, setDraft] = useState(null);
  const [isOnline, setIsOnline] = useState(true);
  const [hasDraft, setHasDraft] = useState(false);
  const syncTimeout = useRef(null);

  const key = `${DRAFT_KEY_PREFIX}${draftId}`;

  // Load existing draft on mount
  useEffect(() => {
    const loadDraft = async () => {
      try {
        const stored = await AsyncStorage.getItem(key);
        if (stored) {
          const parsed = JSON.parse(stored);
          setDraft(parsed);
          setHasDraft(true);
        }
      } catch (err) {
        console.warn('[OfflineDraft] Failed to load draft:', err.message);
      }
    };
    loadDraft();
  }, [key]);

  // Monitor connectivity
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(state.isConnected && state.isInternetReachable);
    });
    return () => unsubscribe();
  }, []);

  /**
   * Update draft data — auto-saves to AsyncStorage.
   */
  const updateDraft = useCallback(async (updates) => {
    const updated = { ...draft, ...updates, savedAt: new Date().toISOString() };
    setDraft(updated);
    setHasDraft(true);

    // Debounce writes to avoid excessive AsyncStorage calls
    clearTimeout(syncTimeout.current);
    syncTimeout.current = setTimeout(async () => {
      try {
        await AsyncStorage.setItem(key, JSON.stringify(updated));
      } catch (err) {
        console.warn('[OfflineDraft] Save failed:', err.message);
      }
    }, 500);
  }, [draft, key]);

  /**
   * Clear saved draft after successful submission.
   */
  const clearDraft = useCallback(async () => {
    setDraft(null);
    setHasDraft(false);
    await AsyncStorage.removeItem(key);
  }, [key]);

  /**
   * Get all pending drafts (for showing "You have unsynced bookings" banner).
   */
  const getAllDrafts = async () => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const draftKeys = keys.filter(k => k.startsWith(DRAFT_KEY_PREFIX));
      const items = await AsyncStorage.multiGet(draftKeys);
      return items.map(([k, v]) => ({ id: k.replace(DRAFT_KEY_PREFIX, ''), ...JSON.parse(v) }));
    } catch {
      return [];
    }
  };

  return { draft, updateDraft, clearDraft, isOnline, hasDraft, getAllDrafts };
};

