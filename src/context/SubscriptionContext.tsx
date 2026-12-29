import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useAuth } from '../firebase/authContext';

export type ProPlan = 'free' | 'starter' | 'gold' | 'academy';
export type UpgradeReason =
  | 'presentations'
  | 'move-prediction'
  | 'academy-license'
  | 'legends'
  | 'general';

interface SubscriptionContextValue {
  isPro: boolean;
  plan: ProPlan;
  isAdminOverride: boolean;
  canUseMovePrediction: boolean;
  canUsePresentations: boolean;
  canUseAcademyLicense: boolean;
  canUseLegends: boolean;
  modalOpen: boolean;
  modalReason: UpgradeReason;
  openUpgrade: (reason?: UpgradeReason) => void;
  closeUpgrade: () => void;
}

const SubscriptionContext = createContext<SubscriptionContextValue | null>(null);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, playerProfile } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalReason, setModalReason] = useState<UpgradeReason>('general');

  const openUpgrade = useCallback((reason: UpgradeReason = 'general') => {
    setModalReason(reason);
    setModalOpen(true);
  }, []);

  const closeUpgrade = useCallback(() => {
    setModalOpen(false);
  }, []);

  const effectivePlan: ProPlan = useMemo(() => {
    if (isAdmin) return 'academy';
    if (playerProfile?.banned) return 'free';
    const raw = playerProfile?.plan;
    if (raw === 'starter' || raw === 'gold' || raw === 'academy') return raw;
    return 'free';
  }, [isAdmin, playerProfile?.banned, playerProfile?.plan]);

  const value = useMemo<SubscriptionContextValue>(() => {
    const isPro = effectivePlan !== 'free';
    return {
      isPro,
      plan: effectivePlan,
      isAdminOverride: isAdmin,
      canUseMovePrediction: isPro,
      canUseLegends: isPro,
      canUsePresentations: effectivePlan === 'gold' || effectivePlan === 'academy',
      canUseAcademyLicense: effectivePlan === 'academy',
      modalOpen,
      modalReason,
      openUpgrade,
      closeUpgrade,
    };
  }, [effectivePlan, isAdmin, modalOpen, modalReason, openUpgrade, closeUpgrade]);

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};

export function useSubscription(): SubscriptionContextValue {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error('useSubscription must be used inside <SubscriptionProvider>');
  }
  return ctx;
}
