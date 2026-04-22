"use client";

import { createContext, useCallback, useContext, useState } from "react";
import type { CustomerProfile } from "../checkout/checkout.types";

type CustomerProfileContextType = {
  profile: CustomerProfile | null;
  saveProfile: (profile: Partial<CustomerProfile>) => void;
  updateProfile: (updates: Partial<CustomerProfile>) => void;
  clearProfile: () => void;
  hasProfile: boolean;
};

const CustomerProfileContext = createContext<CustomerProfileContextType | undefined>(undefined);

export function CustomerProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<CustomerProfile | null>(null);

  const saveProfile = useCallback((newProfile: Partial<CustomerProfile>) => {
    const profileData: CustomerProfile = {
      name: newProfile.name || "",
      phone: newProfile.phone || "",
      email: newProfile.email,
      preferredPayment: newProfile.preferredPayment || "cash",
      deliveryAddress: newProfile.deliveryAddress,
      lastUpdated: new Date().toISOString(),
    };

    setProfile(profileData);
  }, []);

  const updateProfile = useCallback((updates: Partial<CustomerProfile>) => {
    setProfile((prev) => {
      if (!prev) {
        return {
          name: updates.name || "",
          phone: updates.phone || "",
          email: updates.email,
          preferredPayment: updates.preferredPayment || "cash",
          deliveryAddress: updates.deliveryAddress,
          lastUpdated: new Date().toISOString(),
        };
      }

      return {
        ...prev,
        ...updates,
        lastUpdated: new Date().toISOString(),
      };
    });
  }, []);

  const clearProfile = useCallback(() => {
    setProfile(null);
  }, []);

  const hasProfile = Boolean(profile);

  return (
    <CustomerProfileContext.Provider
      value={{
        profile,
        saveProfile,
        updateProfile,
        clearProfile,
        hasProfile,
      }}
    >
      {children}
    </CustomerProfileContext.Provider>
  );
}

export function useCustomerProfile() {
  const ctx = useContext(CustomerProfileContext);
  if (!ctx) throw new Error("useCustomerProfile must be used inside CustomerProfileProvider");
  return ctx;
}