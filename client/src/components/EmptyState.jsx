export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-white border border-[#E3E3EA] rounded-2xl p-10 text-center shadow-card">
      {Icon && (
        <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-[#F0F0F5] flex items-center justify-center">
          <Icon className="h-6 w-6 text-[#9292A5]" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#36364A]">{title}</h3>
      {description && <p className="text-sm text-[#9292A5] mt-1 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
