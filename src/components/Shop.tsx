/** The entrance to the showroom, run by the graphics card. */
export default function Shop({ enter }: { enter: () => void }) {
  return (
    <section id="shop" data-part="shop" className="sheet right shop" aria-label="Shop" tabIndex={-1}>
      <div className="hold">
        <div className="panel">
          <h2>ACEL Merch</h2>
          <p>Wear your identity. Represent ACEL.</p>
          <a className="shop-now" href="/shop" onPointerEnter={warm} onFocus={warm} onTouchStart={warm} onClick={(e) => {
            if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a new tab or window opens /shop by itself
            e.preventDefault(); enter();
          }}>Shop Now <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
  );
}
/** Fetches the code of the showroom as soon as someone reaches for the button. */
const warm = () => { void import("../lib/showroom").catch(() => {}); };
