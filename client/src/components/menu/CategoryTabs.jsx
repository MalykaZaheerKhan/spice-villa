// CategoryTabs.jsx - row of category buttons above the dishes.
// Props:
//   categories : ['All', 'Starters', 'Mains', ...]
//   active     : the selected category name
//   onChange   : function called with the clicked category name

function CategoryTabs({ categories, active, onChange }) {
  return (
    <div className="d-flex flex-wrap gap-2">
      {categories.map((name) => (
        <button
          key={name}
          type="button"
          className={`sv-pill ${name === active ? 'sv-pill-on' : ''}`}
          onClick={() => onChange(name)}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

export default CategoryTabs;