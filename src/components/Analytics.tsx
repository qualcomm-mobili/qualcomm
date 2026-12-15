import Script from "next/script";
import { GTM_ID } from "@/lib/analytics";
import { ContactClicks } from "./ContactClicks";

/** Google Tag Manager y clics en teléfono y correo, solo si existe NEXT_PUBLIC_GTM_ID. */
export function Analytics() {
  if (!GTM_ID) return null;
  return (
    <>
      <ContactClicks />
      <Script id="gtm" strategy="afterInteractive">
        {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
      </Script>
    </>
  );
}
