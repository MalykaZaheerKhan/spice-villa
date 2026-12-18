// client/src/pages/public/Menu.jsx
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import CategoryTabs from "../../components/menu/CategoryTabs";
import DishCard from "../../components/menu/DishCard";
import CartDrawer from "../../components/menu/CartDrawer";
import { getMenuItems } from "../../api/menu";
import useCart from "../../hooks/useCart";

function Menu() {
  const navigate = useNavigate();
  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [cartOpen, setCartOpen] = useState(false);

  const { items, addItem, updateQuantity, removeItem } = useCart();

  const fetchAndNormalizeMenu = async () => {
    const data = await getMenuItems();
    return (Array.isArray(data) ? data : []).map((d) => ({
      ...d,
      price: Number(d.price),
      available: Boolean(d.is_available),
    }));
  };

  const loadMenu = async () => {
    setLoading(true);
    setError("");
    try {
      const normalized = await fetchAndNormalizeMenu();
      setDishes(normalized);
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load the menu. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetchAndNormalizeMenu()
      .then((normalized) => {
        if (!cancelled) {
          setDishes(normalized);
          setError("");
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "Could not load the menu. Please try again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(
      new Set(dishes.map((d) => d.category).filter(Boolean))
    );
    return ["All", ...unique];
  }, [dishes]);

  const visibleDishes =
    activeCategory === "All"
      ? dishes
      : dishes.filter((dish) => dish.category === activeCategory);

  const cartQtyMap = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      map.set(item.id, item.quantity);
    }
    return map;
  }, [items]);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      {/* Menu Heading */}
      <section className="py-5 text-center">
        <div className="container">
          <h1 className="display-5 fw-bold">Our Menu</h1>
          <div className="sv-divider"></div>
          <p className="sv-muted">
            Authentic flavours, freshly prepared for you.
          </p>
        </div>
      </section>

      {/* Category Navigation */}
      <section className="pb-3">
        <div className="container">
          <CategoryTabs
            categories={categories}
            active={activeCategory}
            onChange={setActiveCategory}
          />
        </div>
      </section>

      {/* Food Items */}
      <section className="pb-5">
        <div className="container">
          {loading && (
            <div className="text-center py-5">
              <div className="spinner-border sv-accent" role="status">
                <span className="visually-hidden">Loading menu...</span>
              </div>
              <p className="sv-muted mt-2 mb-0">Loading fresh menu items...</p>
            </div>
          )}

          {!loading && error && (
            <div className="alert alert-danger d-flex justify-content-between align-items-center">
              <span>{error}</span>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger rounded-pill px-3"
                onClick={loadMenu}
              >
                Retry
              </button>
            </div>
          )}

          {!loading && !error && visibleDishes.length === 0 && (
            <div className="text-center py-5">
              <p className="sv-muted mb-0">
                No dishes found in this category.
              </p>
            </div>
          )}

          {!loading && !error && visibleDishes.length > 0 && (
            <div className="row g-4">
              {visibleDishes.map((dish) => {
                const qty = cartQtyMap.get(dish.id) || 0;
                return (
                  <div className="col-12 col-sm-6 col-lg-4" key={dish.id}>
                    <DishCard
                      dish={dish}
                      quantity={qty}
                      onAdd={() => addItem(dish)}
                      onIncrease={() => updateQuantity(dish.id, qty + 1)}
                      onDecrease={() => updateQuantity(dish.id, qty - 1)}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Floating Cart */}
      <button
        type="button"
        className="btn sv-btn rounded-pill position-fixed bottom-0 end-0 m-3 px-4"
        onClick={() => setCartOpen(true)}
      >
        Cart ({totalItems})
      </button>

      {/* Cart Drawer */}
      <CartDrawer
        show={cartOpen}
        items={items}
        onClose={() => setCartOpen(false)}
        onIncrease={(id) => updateQuantity(id, (cartQtyMap.get(id) || 0) + 1)}
        onDecrease={(id) => updateQuantity(id, (cartQtyMap.get(id) || 0) - 1)}
        onRemove={removeItem}
        onCheckout={() => {
          setCartOpen(false);
          navigate("/checkout");
        }}
      />
    </>
  );
}

export default Menu;
