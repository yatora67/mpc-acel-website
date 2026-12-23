import { connect } from "../lib/content";

const icons = {
  facebook: "M13.6 23v-8.900h3l.6-3.700h-3.600V8c0-1 .5-2 2.100-2h1.600V2.900S15.800 2.600 14.400 2.600c-3 0-4.900 1.800-4.900 5v2.800H6.200v3.700h3.300V23z",
  discord: "M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189Z",
  email: "M2 5h20v14H2zM4.600 7l7.400 5.700L19.400 7zM4 8.900V17h16V8.900l-8 6.100z",
};

/** The Wi-Fi antenna sends one signal line to each of these (`signals` in src/lib/machine.ts). */
export default function Connect() {
  const links = [
    connect.facebook && { icon: icons.facebook, label: "Follow us on Facebook", href: connect.facebook, out: true },
    connect.discord && { icon: icons.discord, label: "Join our Discord", href: connect.discord, out: true },
    { icon: icons.email, label: connect.email, href: `mailto:${connect.email}`, out: false },
  ].filter((l) => !!l);
  return (
    <section id="connect" data-part="connect" className="sheet connect" aria-label="Connect with us" tabIndex={-1}>
      <div className="hold">
        <div className="panel">
          <h2>Connect with us</h2>
          <ul>
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} {...(l.out && { target: "_blank", rel: "noreferrer" })} aria-label={l.out ? undefined : `Email ${l.label}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path fillRule="evenodd" d={l.icon} /></svg><span>{l.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
