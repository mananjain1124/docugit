export default function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <div className="h-8 w-8 rounded-full border-2 border-[#E9E5FF] border-t-[#403F5E] animate-spin" />
      <p className="text-sm text-[#9292A5] font-medium">{message}</p>
    </div>
  );
}
