import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { AdminCategoryRow } from "@/features/admin-categories/api";

type AdminCategoriesState = {
  items: AdminCategoryRow[];
  isHydrated: boolean;
  isLoading: boolean;
  error: string | null;
};

const initialState: AdminCategoriesState = {
  items: [],
  isHydrated: false,
  isLoading: false,
  error: null,
};

const adminCategoriesSlice = createSlice({
  name: "adminCategories",
  initialState,
  reducers: {
    setAdminCategories(state, action: PayloadAction<AdminCategoryRow[]>) {
      state.items = action.payload;
      state.isHydrated = true;
      state.error = null;
    },
    setAdminCategoriesLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setAdminCategoriesError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
  },
});

export const {
  setAdminCategories,
  setAdminCategoriesLoading,
  setAdminCategoriesError,
} = adminCategoriesSlice.actions;

export default adminCategoriesSlice.reducer;
