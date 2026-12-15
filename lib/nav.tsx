import React, { createContext, useContext } from 'react';

export type NavApi = {
  openMenu: () => void;
  navigate: (name: string, params?: any) => void;
  goTab: (i: number) => void;
  openSearch?: () => void;
  /** راهنما: بدون شناسه = فهرست آموزش بخش‌ها؛ با شناسه = آموزش همان بخش */
  openHelp?: (section?: string) => void;
};

const NavCtx = createContext<NavApi | null>(null);
export const NavProvider = NavCtx.Provider;
export function useNav(): NavApi | null { return useContext(NavCtx); }
