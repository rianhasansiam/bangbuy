"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Search, ShoppingCart, Heart, User, Menu, Shield } from "lucide-react";
import Link from "@/lib/i18n/navigation";
import { DesktopCategoryMenu, MobileCategoryMenu } from "./CategoryNavigation";
import type { PublicCategoryNode } from "@/features/categories/api";

type PublicNavbarProps = {
  categories: PublicCategoryNode[];
  isSignedIn: boolean;
  isAdmin: boolean;
};

/** Catalog navigation. The server provides only the account link state. */
export default function PublicNavbar({ categories, isSignedIn, isAdmin }: PublicNavbarProps) {
  const t = useTranslations("Navigation");
  const [open, setOpen] = useState(false);
  const accountHref = isSignedIn ? "/profile" : "/login";
  const accountLabel = t(isSignedIn ? "myProfile" : "signIn");
  return <header className="sticky top-0 z-40 border-b border-brand-border bg-white">
    <nav aria-label={t("allProducts")} className="relative mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4">
      <Link href="/" className="me-auto text-3xl font-black tracking-tighter">Bang<span className="text-brand-red">Buy</span></Link>
      <div className="hidden items-center gap-2 xl:flex">
        <DesktopCategoryMenu categories={categories} active={false} />
        <Link href="/products" className="rounded-xl px-3 py-2 font-semibold">{t("allProducts")}</Link>
        <Link href="/about" className="rounded-xl px-3 py-2 font-semibold">{t("about")}</Link>
        {isAdmin && <Link href="/admin" className="inline-flex items-center gap-2 rounded-xl px-3 py-2 font-semibold hover:bg-brand-light-bg"><Shield className="h-4 w-4" />{t("admin")}</Link>}
      </div>
      <Link href="/search" aria-label={t("searchProducts")} className="rounded-xl p-3 hover:bg-brand-light-bg"><Search className="h-5 w-5" /></Link>
      <Link href={accountHref} aria-label={accountLabel} className="flex items-center gap-2 rounded-xl p-3 hover:bg-brand-light-bg">
        <User className="h-5 w-5" />
        <span className="hidden text-sm font-semibold sm:inline">{accountLabel}</span>
      </Link>
      <Link href="/wishlist" aria-label={t("wishlist")} className="rounded-xl p-3 hover:bg-brand-light-bg"><Heart className="h-5 w-5" /></Link>
      <Link href="/cart" aria-label={t("cart")} className="rounded-xl p-3 hover:bg-brand-light-bg"><ShoppingCart className="h-5 w-5" /></Link>
      <button type="button" aria-label={t("openMenu")} aria-expanded={open} onClick={() => setOpen(value => !value)} className="rounded-xl p-3 xl:hidden"><Menu className="h-5 w-5" /></button>
      {open && <div className="w-full border-t border-brand-border pt-3 xl:hidden">
        <MobileCategoryMenu categories={categories} onNavigate={() => setOpen(false)} />
        <Link href="/products" className="block p-3">{t("allProducts")}</Link>
        <Link href="/contact" className="block p-3">{t("contact")}</Link>
        {isAdmin && <Link href="/admin" className="flex items-center gap-2 p-3"><Shield className="h-4 w-4" />{t("admin")}</Link>}
        <Link href={accountHref} className="block p-3">{accountLabel}</Link>
      </div>}
    </nav>
  </header>;
}
