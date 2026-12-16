import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { AdminProduct } from "@/features/admin-products/api";

type AdminProductsState = {
  items: AdminProduct[];
  isLoading: boolean;
  error: string | null;
};

const initialState: AdminProductsState = {
  items: [],
  isLoading: false,
  error: null,
};

const adminProductsSlice = createSlice({
  name: "adminProducts",
  initialState,
  reducers: {
    setAdminProducts(state, action: PayloadAction<AdminProduct[]>) {
      state.items = action.payload;
      state.error = null;
    },
    setAdminProductsLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setAdminProductsError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
  },
});

export const {
  setAdminProducts,
  setAdminProductsLoading,
  setAdminProductsError,
} = adminProductsSlice.actions;

export default adminProductsSlice.reducer;
