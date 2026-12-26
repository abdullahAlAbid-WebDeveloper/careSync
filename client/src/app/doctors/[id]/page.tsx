import DoctorBooking from "./doctor-booking";

export const instant = false;

export default async function DoctorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <DoctorBooking key={id} doctorId={id} />;
}
