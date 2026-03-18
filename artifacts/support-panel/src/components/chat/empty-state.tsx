export function EmptyChatState() {
  return (
    <div className="flex flex-col items-center justify-center h-full bg-wa-panel text-center px-6 border-b-[6px] border-primary">
      <div className="w-72 h-40 mb-8 opacity-20 relative">
        <div className="absolute inset-0 bg-gradient-to-br from-primary to-emerald-500 rounded-[40px] rotate-6 scale-90 blur-xl mix-blend-screen" />
        <div className="absolute inset-0 bg-card rounded-[40px] border border-border shadow-2xl flex items-center justify-center -rotate-3 transition-transform hover:rotate-0 duration-500">
          <div className="w-20 h-20 bg-gradient-to-br from-primary to-emerald-500 rounded-full flex items-center justify-center shadow-inner">
             <svg viewBox="0 0 24 24" className="w-10 h-10 fill-white" fill="currentColor">
               <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
             </svg>
          </div>
        </div>
      </div>
      <h2 className="text-[32px] font-light text-foreground mb-4 font-display">WhatsApp Support Panel</h2>
      <p className="text-muted-foreground text-[15px] max-w-md leading-relaxed">
        Send and receive messages seamlessly. Select a chat from the sidebar to start a conversation or view history.
      </p>
      <div className="mt-10 flex items-center gap-2 text-xs text-muted-foreground/60 font-medium tracking-wide uppercase">
        <svg viewBox="0 0 10 12" width="10" height="12" fill="currentColor">
           <path d="M5.008 1.46c1.666 0 3.018 1.341 3.018 3.003v1.89h.262c.594 0 1.077.478 1.077 1.066v3.136c0 .588-.483 1.066-1.077 1.066H1.728c-.594 0-1.077-.478-1.077-1.066V7.419c0-.588.483-1.066 1.077-1.066h.262v-1.89c0-1.662 1.352-3.003 3.018-3.003zm0 1.346c-.923 0-1.671.737-1.671 1.657v1.89h3.341v-1.89c0-.92-.748-1.657-1.67-1.657z" />
        </svg>
        End-to-end encrypted
      </div>
    </div>
  );
}
