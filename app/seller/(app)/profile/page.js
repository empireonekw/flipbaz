import { Suspense } from "react";
import { PasswordForm, ProfileForm } from "@/app/dashboard/profile/ProfileForms";
import { requireSeller } from "@/lib/auth/dal";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { SellerHeader } from "../ui";

export const metadata = { title: "Settings" };

async function Profile() {
  const seller = await requireSeller("/seller/profile");
  await connectDB();
  const extra = await User.findById(seller.id).select("storeName").lean();
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <ProfileForm
        seller
        user={{ name: seller.name, email: seller.email, phone: seller.phone, whatsapp: seller.whatsapp, city: seller.city, storeName: extra?.storeName ?? "" }}
      />
      <PasswordForm />
    </div>
  );
}

export default function SellerProfilePage() {
  return (
    <>
      <SellerHeader title="Settings" description="Your shop name and how Flip Baz reaches you." />
      <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-surface-2" />}>
        <Profile />
      </Suspense>
    </>
  );
}
