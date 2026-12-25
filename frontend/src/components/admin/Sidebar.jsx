import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LuLayoutDashboard,
  LuCirclePlus,
  LuPackage,
  LuShoppingBag,
  LuGlobe,
  LuRotateCcw,
  LuArrowLeftRight,
  LuArrowUpRight,
} from "react-icons/lu";

const NAV_GROUPS = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", icon: LuLayoutDashboard, path: "/admin" },
      { label: "Storefront", icon: LuGlobe, path: "/admin/storefront" },
    ],
  },
  {
    title: "Catalog",
    items: [
      { label: "Add Product", icon: LuCirclePlus, path: "/admin/add" },
      { label: "Products", icon: LuPackage, path: "/admin/lists" },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "Orders", icon: LuShoppingBag, path: "/admin/orders" },
      {
        label: "Returns & Exchanges",
        icon: LuArrowLeftRight,
        path: "/admin/aftersales",
      },
      { label: "Refunds", icon: LuRotateCcw, path: "/admin/refunds" },
    ],
  },
];

function SidebarContent({ pathname, onNavigate }) {
  return (
    <div className="flex flex-col h-full justify-between">
      <nav className="flex flex-col gap-5 px-3.5 pt-6 flex-1 overflow-y-auto">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 mb-2">
              {group.title}
            </p>
            {group.items.map(({ label, icon: Icon, path }) => {
              const isActive = pathname === path;
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => onNavigate(path)}
                  className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-medium transition-colors group w-full text-left cursor-pointer ${
                    isActive
                      ? "text-white"
                      : "text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]"
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="admin-active-nav"
                      transition={{
                        type: "spring",
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-xl bg-gradient-to-r from-blue-600/25 via-blue-500/15 to-cyan-500/10 border border-blue-400/30 shadow-sm shadow-blue-500/10"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-[18px] h-[18px] shrink-0 transition-colors ${
                      isActive
                        ? "text-blue-400"
                        : "text-slate-500 group-hover:text-blue-400"
                    }`}
                  />
                  <span className="relative z-10 truncate">{label}</span>
                  {isActive && (
                    <span className="relative z-10 ml-auto w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]" />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-3.5 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => onNavigate("/")}
          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-[13px] font-medium text-slate-300 hover:text-white bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] transition-all w-full cursor-pointer group"
        >
          <span className="flex items-center gap-2.5">
            <LuGlobe className="w-4 h-4 text-cyan-400" />
            Live Storefront
          </span>
          <LuArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </button>
      </div>
    </div>
  );
}

function Sidebar({ isOpen = false, onClose }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleNavigate = (path) => {
    navigate(path);
    if (onClose) onClose();
  };

  return (
    <>
      <aside className="hidden md:flex w-[252px] fixed top-0 left-0 bottom-0 bg-[#080d1a]/90 backdrop-blur-xl border-r border-white/[0.06] z-20 pt-[64px] flex-col">
        <SidebarContent pathname={pathname} onNavigate={handleNavigate} />
      </aside>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="fixed top-0 left-0 bottom-0 w-[264px] bg-[#080d1a] border-r border-white/[0.08] z-50 pt-[64px] flex flex-col md:hidden"
            >
              <SidebarContent pathname={pathname} onNavigate={handleNavigate} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

export default Sidebar;
