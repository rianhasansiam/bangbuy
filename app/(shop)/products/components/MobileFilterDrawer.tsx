"use client";

import { useEffect } from "react";
import { useInterfaceTranslations } from "@/components/i18n/translate";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { CatalogFacets } from "@/features/products/api";

import FilterSidebar, { type CatalogFilterState } from "./FilterSidebar";

type Props = {
  open: boolean;
  onClose: () => void;
  filters: CatalogFilterState;
  onChange: (next: CatalogFilterState) => void;
  onReset: () => void;
  facets: CatalogFacets | null;
};

export default function MobileFilterDrawer({
  open,
  onClose,
  filters,
  onChange,
  onReset,
  facets,
}: Props) {
  const i18n = useInterfaceTranslations("InterfaceProductsComponentsMobileFilterDrawer");
  useEffect(() => {
    if (!open) return;
    // The overlay and focus trap outlive the hidden panel on a desktop resize.
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) onClose();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open, onClose]);

  return (
    <Sheet open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <SheetContent
        side="left"
        aria-describedby={undefined}
        className="w-[88%] max-w-sm gap-0 bg-brand-light-bg p-0 lg:hidden"
      >
        <SheetHeader className="bg-brand-black px-4 py-3 text-brand-white">
          <SheetTitle className="text-base font-bold text-brand-white">
            {i18n("Product filters")}</SheetTitle>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <FilterSidebar
            className="static max-h-none"
            filters={filters}
            onChange={onChange}
            onReset={onReset}
            facets={facets}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
