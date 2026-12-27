import { notFound, redirect } from "next/navigation";
import { bookingSlots } from "@/lib/domain";
import { getBusyPeriods, getSpotComputed } from "@/lib/queries";
import { BookingFlow } from "../../../_components/BookingFlow";

export default async function BookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getSpotComputed(id);
  if (!data) notFound();
  if (!data.live || data.rooms.length === 0) redirect(`/app/spot/${id}`);
  return (
    <BookingFlow spot={data.spot} rooms={data.rooms} slots={bookingSlots()} busy={await getBusyPeriods(id)} />
  );
}
