import { Skeleton } from "@/components/ui/skeleton";

// AUD-089: public and sign-in pages stream a plain centred card while the page loads. Decorative.
export default function Loading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading" className="mx-auto mt-16 w-full max-w-md px-4">
      <Skeleton className="mb-3 h-7 w-48" />
      <Skeleton className="mb-2 h-4 w-full" />
      <Skeleton className="mb-6 h-4 w-3/4" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}
