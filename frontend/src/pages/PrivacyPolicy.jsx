import { useContext } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  LuShieldCheck,
  LuLock,
  LuEye,
  LuFileText,
  LuBell,
  LuUserCheck,
  LuMail,
} from "react-icons/lu";
import { Title } from "../boutique/UI";
import { shopDataContext } from "../context/ShopContext";

const SECTIONS = [
  {
    icon: LuShieldCheck,
    eyebrow: "01 · Collection",
    title: "Information We Collect",
    content:
      "When you visit Vastra or place an order, we collect personal details you provide directly—including your name, email address, delivery address, phone number, and payment confirmation. We also collect essential device and session data to keep your bag, wishlist, and browsing smooth.",
  },
  {
    icon: LuEye,
    eyebrow: "02 · Usage",
    title: "How We Use Your Information",
    content:
      "We use your information to craft, pack, and deliver your orders, send timely order and shipping updates, and assist you through customer care. With your permission, we may share seasonal collections, festive edits, and private previews.",
  },
  {
    icon: LuLock,
    eyebrow: "03 · Security",
    title: "Data Security & Protection",
    content:
      "Your privacy is treated with the utmost care. Vastra uses SSL encryption and verified payment gateways such as Razorpay to protect your transactions. Sensitive card or banking credentials are never stored on our servers.",
  },
  {
    icon: LuUserCheck,
    eyebrow: "04 · Sharing",
    title: "Sharing Your Data",
    content:
      "We never sell or rent your personal information. Data is shared strictly with trusted partners required to fulfill your order—such as courier services for delivery and payment processors for secure settlement.",
  },
  {
    icon: LuFileText,
    eyebrow: "05 · Cookies",
    title: "Cookies & Preferences",
    content:
      "Cookies and local storage help remember your shopping bag, saved wishlist pieces, and recent searches. You may disable cookies in your browser settings at any time, though certain store features may be limited.",
  },
  {
    icon: LuBell,
    eyebrow: "06 · Your Rights",
    title: "Access, Updates & Contact",
    content:
      "You may review, update, or request deletion of your personal data and saved delivery addresses at any time. Reach out to our concierge team for any privacy-related requests.",
  },
];

export default function PrivacyPolicy() {
  const { content } = useContext(shopDataContext);
  const supportEmail = content?.support || "support@vastra.in";

  return (
    <main className="v wrap page privacyPage">
      <Title>Privacy Policy</Title>

      <motion.header
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="privacyIntro"
      >
        <p>
          At Vastra, we honour your trust as deeply as our craftsmanship. Here
          is how we safeguard your personal details across every visit and
          order.
        </p>
        <span className="privacyUpdated">Last Updated · December 2026</span>
      </motion.header>

      <div className="privacyGrid">
        {SECTIONS.map((sec, idx) => {
          const Icon = sec.icon;
          return (
            <motion.article
              key={sec.title}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: idx * 0.06 }}
              className="privacyCard"
            >
              <div className="privacyCardTop">
                <div className="privacyIcon">
                  <Icon />
                </div>
                <div>
                  <p className="vEyebrow">{sec.eyebrow}</p>
                  <h3>{sec.title}</h3>
                </div>
              </div>
              <p className="privacyCopy">{sec.content}</p>
            </motion.article>
          );
        })}
      </div>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.3 }}
        className="privacyBanner"
      >
        <p className="vEyebrow">Vastra Concierge</p>
        <h3>Questions about your privacy?</h3>
        <p>
          Our support team is available to help with data access, address
          removal, or any privacy inquiries.
        </p>
        <div className="privacyBannerActions">
          <a href={`mailto:${supportEmail}`} className="cta">
            <LuMail /> Contact Privacy Team
          </a>
          <Link to="/contact" className="vOutlineBtn">
            Visit Contact Page
          </Link>
        </div>
      </motion.section>
    </main>
  );
}
