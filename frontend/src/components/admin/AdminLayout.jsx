import { useState } from "react";
import { motion } from "framer-motion";
import Nav from "./Nav";
import Sidebar from "./Sidebar";

function AdminLayout({ children, className = "" }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <div
      className="min-h-screen bg-[#060a14] text-white overflow-x-hidden antialiased relative"
      style={{ fontFamily: "Inter, Manrope, sans-serif" }}
    >
      {/* Ambient studio lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-32 left-48 w-[480px] h-[480px] rounded-full bg-blue-600/[0.08] blur-[120px]" />
        <div className="absolute top-1/3 -right-24 w-[420px] h-[420px] rounded-full bg-cyan-500/[0.06] blur-[110px]" />
        <div className="absolute bottom-0 left-1/3 w-[360px] h-[360px] rounded-full bg-indigo-500/[0.06] blur-[120px]" />
      </div>

      <Nav
        onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
        isSidebarOpen={isSidebarOpen}
      />
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <main className="relative z-10 ml-0 md:ml-[252px] pt-[64px] min-h-screen flex flex-col">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="w-full flex-1 px-4 sm:px-6 lg:px-8 py-7 md:py-9 max-w-[1440px] mx-auto"
        >
          <div className={`w-full ${className}`}>{children}</div>
        </motion.div>
      </main>
    </div>
  );
}

export default AdminLayout;
