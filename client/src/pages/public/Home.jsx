// client/src/pages/public/Home.jsx
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import AvailabilityForm from "../../components/reservation/AvailabilityForm";
import { getMenuItems } from "../../api/menu";
import formatPrice from "../../utils/formatPrice";

const infoStrip = [
  { label: "Opening Hours", value: "Daily: 12:00 PM – 12:00 AM" },
  { label: "Address", value: "Main Masjid Shuhada Road, Farid Town, Sahiwal" },
  { label: "Phone", value: "0309-4556000" },
];

const cuisines = [
  {
    name: "BBQ & Tikka",
    text: "Charcoal-grilled Malai Boti, seekh kabab, and smoky tikka platters.",
  },
  {
    name: "Karahi & Handi",
    text: "Sizzling Shinwari mutton karahi and slow-simmered Makhni handi.",
  },
  {
    name: "Chinese & Fast Food",
    text: "Freshly wok-tossed Chinese specialties, crispy starters, and platters.",
  },
  {
    name: "Biryani & Coolers",
    text: "Fragrant saffron dum biryani, Shahi Tukray, and chilled beverages.",
  },
];

function Home() {
  const [menuItems, setMenuItems] = useState([]);
  const [loadingMenu, setLoadingMenu] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getMenuItems()
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setMenuItems(data);
        }
      })
      .catch(() => {
        // Keep page resilient if API is temporarily unreachable
      })
      .finally(() => {
        if (!cancelled) setLoadingMenu(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const popularDishes = menuItems
    .filter((d) => d.is_available !== false)
    .slice(0, 3);

  const gallery = [
    { src: "/images/ambience/courtyard-hero.jpg", alt: "Spice Villa Sahiwal Courtyard & Fountain" },
    { src: "/images/ambience/night-facade.jpg", alt: "Spice Villa Sahiwal Illuminated Facade" },
    { src: "/images/ambience/indoor-hall.jpg", alt: "Spice Villa Sahiwal Indoor Dining Hall" },
    { src: "/images/ambience/courtyard-walkway.jpg", alt: "Spice Villa Sahiwal Evening Walkway" },
    { src: "/images/ambience/pergola-dining.jpg", alt: "Spice Villa Sahiwal Outdoor Pergola Seating" },
    { src: "/images/ambience/courtyard-event.jpg", alt: "Spice Villa Sahiwal Courtyard Celebrations" },
  ];

  return (
    <>
      {/* ========== 1. HERO + INFO STRIP ========== */}
      <section className="sv-hero text-center">
        <div className="container py-5">
          <h1 className="display-4 fw-bold">
            Welcome to <span className="sv-accent">Spice Villa</span>
          </h1>
          <div className="sv-divider"></div>
          <p className="lead sv-muted">
            BBQ &amp; Tikka, traditional Karahi, Chinese &amp; family dining in Farid Town, Sahiwal.
          </p>
          <div className="d-grid gap-2 d-sm-flex justify-content-sm-center mt-4">
            <Link to="/menu" className="btn btn-lg px-4 sv-btn">Order Online</Link>
            <Link to="/reserve" className="btn btn-lg px-4 sv-btn-outline">Reserve a Table</Link>
          </div>
        </div>

        <div className="sv-hero-info">
          <div className="container py-3">
            <div className="row g-3">
              {infoStrip.map((item) => (
                <div className="col-12 col-md-4" key={item.label}>
                  <h6 className="sv-accent mb-1">{item.label}</h6>
                  <p className="mb-0 sv-muted">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ========== 2. CUISINES ========== */}
      <section className="py-5">
        <div className="container">
          <h2 className="text-center">Our Cuisines</h2>
          <div className="sv-divider mb-4"></div>
          <div className="row g-4">
            {cuisines.map((c, i) => (
              <div className="col-12 col-sm-6 col-lg-3" key={c.name}>
                <div className="card sv-card h-100 text-center p-3">
                  <div className="sv-circle mx-auto mb-3">{i + 1}</div>
                  <h5>{c.name}</h5>
                  <p className="mb-0 sv-muted">{c.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ========== 3. POPULAR DISHES (Live from DB) ========== */}
      <section className="sv-faded py-5">
        <div className="container">
          <h2 className="text-center">Popular Dishes</h2>
          <div className="sv-divider mb-4"></div>
          {loadingMenu ? (
            <p className="text-center sv-muted">Loading signature dishes...</p>
          ) : popularDishes.length === 0 ? (
            <p className="text-center sv-muted">Explore our full menu to see today&apos;s dishes.</p>
          ) : (
            <div className="row g-4">
              {popularDishes.map((d) => (
                <div className="col-12 col-md-6 col-lg-4" key={d.id}>
                  <div className="card sv-card h-100">
                    {d.image ? (
                      <div className="ratio ratio-4x3">
                        <img src={d.image} alt={d.name} className="object-fit-cover" />
                      </div>
                    ) : (
                      <div className="sv-photo ratio ratio-4x3">
                        <div>[Dish photo]</div>
                      </div>
                    )}
                    <div className="card-body">
                      {d.category && <span className="badge sv-tag mb-2">{d.category}</span>}
                      <h5 className="card-title">{d.name}</h5>
                      <p className="card-text sv-muted small">{d.description}</p>
                      <strong className="sv-accent">{formatPrice(d.price)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="text-center mt-4">
            <Link to="/menu" className="btn px-4 sv-btn-outline">View Full Menu</Link>
          </div>
        </div>
      </section>

      {/* ========== 4. RESERVATION ========== */}
      <section className="sv-reserve py-5">
        <div className="container">
          <div className="row g-4 align-items-center">
            <div className="col-12 col-lg-6 text-center text-lg-start">
              <h2>Reserve Your Table</h2>
              <p>
                Book online for Rs. 1,000. The amount is deducted from your food
                bill when you dine with us.
              </p>
            </div>
            <div className="col-12 col-lg-6">
              <div className="sv-form-card p-4">
                <AvailabilityForm />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== 5. GALLERY (Live from DB) ========== */}
      {gallery.length > 0 && (
        <section className="sv-gallery py-5">
          <div className="container">
            <h2 className="text-center">Gallery</h2>
            <div className="sv-divider mb-4"></div>
            <div className="row g-3">
              {gallery.map((g) => (
                <div className="col-6 col-md-4" key={g.src}>
                  <div className="ratio ratio-4x3">
                    <img src={g.src} alt={g.alt} className="object-fit-cover rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}

export default Home;