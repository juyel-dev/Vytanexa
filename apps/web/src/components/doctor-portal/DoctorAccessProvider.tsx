'use client';

import { createContext, useContext } from 'react';

const DoctorAccessContext = createContext(false);

export function DoctorAccessProvider({
  isDoctor,
  children,
}: {
  isDoctor: boolean;
  children: React.ReactNode;
}) {
  return <DoctorAccessContext.Provider value={isDoctor}>{children}</DoctorAccessContext.Provider>;
}

export function useDoctorAccess(): boolean {
  return useContext(DoctorAccessContext);
}
