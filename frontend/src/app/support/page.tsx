export default function SupportPage() {
  return (
    <div className="max-w-2xl py-12 space-y-6">
      <h1 className="font-display text-4xl text-ink">FAQ&apos;s &amp; support</h1>
      <div className="space-y-4 text-sm text-stone-700 leading-relaxed">
        <p>
          Need help with an order, allergen information, or a refund? Our guest
          care team is available every day during restaurant hours.
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>Check your email for the confirmation after checkout.</li>
          <li>For dine-in / takeaway, please bring your order number.</li>
          <li>Delivery times depend on how busy the kitchen is.</li>
        </ul>
        <p>
          Replace the copy on this page with your real policies, SLA, and
          contact tree — it is here to mirror the structure of a production
          support hub.
        </p>
      </div>
    </div>
  );
}
