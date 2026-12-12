import InlineLoader from "../components/InlineLoader";
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LuMail, 
  LuPhone, 
  LuMapPin, 
  LuClock, 
  LuSend, 
  LuCircleCheck, 
  LuCircleHelp, 
  LuChevronDown, 
  LuStore, 
  LuUser, 
  LuTag, 
  LuMessageSquare 
} from 'react-icons/lu';
import { Title } from '../boutique/UI';
import { photo } from '../boutique/catalog';
import { sendContactMessage } from '../services/contactService';
import toast from 'react-hot-toast';

const panelClass = 'bg-white border border-(--line) rounded-xl';
const iconClass = 'p-3 rounded-full bg-[#f6eddd] text-(--wine)';
const fieldClass = 'w-full rounded-md bg-(--paper) border border-[#9c8975] pl-10 pr-4 py-3 text-sm text-[#30231e] placeholder:text-[#766458] focus:outline-none focus:border-(--wine) focus:ring-1 focus:ring-(--wine) transition-colors';

const FAQ_ITEMS = [
  {
    q: 'How long will it take to receive a response to my message?',
    a: 'Our dedicated customer support team reviews all incoming inquiries and typically responds within 2 to 24 business hours.',
  },
  {
    q: 'Can I track or modify an existing order via the Contact form?',
    a: 'Yes! Please include your Order ID in the subject or message body so we can quickly look up your order details and assist you.',
  },
  {
    q: 'What are your store operating hours?',
    a: 'Our physical store in Surat is open Monday through Saturday from 9:00 AM to 8:00 PM IST. Our online support operates 24/7.',
  },
  {
    q: 'Do you offer international shipping or custom tailoring?',
    a: 'We currently ship nationwide across India with free shipping on orders above ₹999. For custom sizing or bulk inquiries, reach out to us directly!',
  },
];

function Contacts() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    subject: '',
    message: '',
  });

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState(0);

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.email.trim() || !formData.subject.trim() || !formData.message.trim()) {
      toast.error('Please fill in all required fields');
      return;
    }

    if (formData.message.trim().length < 10) {
      toast.error('Please write a slightly longer message (at least 10 characters)');
      return;
    }

    try {
      setLoading(true);
      const res = await sendContactMessage(formData);
      if (res.success) {
        toast.success(res.message || 'Message sent successfully!');
        setSubmitted(true);
        setFormData({ name: '', email: '', phone: '', subject: '', message: '' });
      } else {
        toast.error(res.message || 'Failed to send message.');
      }
    } catch (err) {
      const errMsg = err.response?.data?.message || 'Failed to send email. Please check your connection.';
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      className="page wrap max-w-7xl text-[#30231e]"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* ─── HEADER / TITLE SECTION ───────────────────────────────────────── */}
      <div className="text-center mb-12">
        <Title>Get in Touch</Title>
        <p className="text-[#69574d] max-w-2xl mx-auto text-sm sm:text-base mt-3 leading-relaxed">
          Have a question about our clothing collections, orders, or custom fitting? Send us a message and our team will get back to you immediately.
        </p>
      </div>

      {/* ─── QUICK INFO HIGHLIGHT CARDS ────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
        {[
          {
            icon: LuMapPin,
            title: 'Our Headquarters',
            desc: 'Varachha Main Road, Surat City, Gujarat, India - 395006',
          },
          {
            icon: LuPhone,
            title: 'Call Us Directly',
            desc: '+91 70460 53000\nMon-Sat from 9am to 8pm IST',
          },
          {
            icon: LuMail,
            title: 'Email Support',
            desc: 'admin@vastra.com\nsupport@vastra.com',
          },
          {
            icon: LuClock,
            title: 'Customer Service Hours',
            desc: 'Available 24/7 for Online Assistance',
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={idx}
              whileHover={{ y: -4, scale: 1.02 }}
              className={`${panelClass} p-6 flex flex-col`}
            >
              <div>
                <div className={`${iconClass} w-fit mb-4`}>
                  <Icon className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-base sm:text-lg text-(--wine) mb-2 leading-tight">
                  {card.title}
                </h3>
              </div>
              <p className="text-[#5c4d45] text-xs sm:text-sm whitespace-pre-line leading-relaxed">
                {card.desc}
              </p>
            </motion.div>
          );
        })}
      </div>

      {/* ─── MAIN CONTENT: FORM & STORE PREVIEW ───────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-20">
        
        {/* Contact Form (LHS) */}
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className={`${panelClass} lg:col-span-7 p-6 sm:p-10`}
        >
          <h2 className="text-2xl font-semibold text-(--wine) mb-2 flex items-center gap-3">
            <LuSend className="text-(--wine) w-5 h-5" /> Send Us A Message
          </h2>
          <p className="text-[#69574d] text-sm mb-8">
            Fill out the form below. We promise to reply promptly with helpful solutions.
          </p>

          {submitted ? (
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-(--paper) border border-(--line) rounded-lg p-6 text-center flex flex-col items-center gap-4 my-6"
            >
              <LuCircleCheck className="w-16 h-16 text-(--wine)" />
              <h3 className="text-xl font-semibold text-(--wine)">Message Delivered Successfully!</h3>
              <p className="text-[#5c4d45] text-sm max-w-md">
                Thank you for contacting Vastra. An automated confirmation email has been dispatched to your email address, and our support staff will get in touch shortly.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="cta"
              >
                Send Another Message
              </button>
            </motion.div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              
              {/* Name & Email */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-[#5c4d45] mb-2 uppercase tracking-wider">
                    Full Name <span className="text-(--wine)">*</span>
                  </label>
                  <div className="relative">
                    <LuUser className="absolute left-3.5 top-3.5 text-[#806039] text-sm" />
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      placeholder="John Doe"
                      required
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5c4d45] mb-2 uppercase tracking-wider">
                    Email Address <span className="text-(--wine)">*</span>
                  </label>
                  <div className="relative">
                    <LuMail className="absolute left-3.5 top-3.5 text-[#806039] text-base" />
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="john@example.com"
                      required
                      className={fieldClass}
                    />
                  </div>
                </div>
              </div>

              {/* Phone & Subject */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-semibold text-[#5c4d45] mb-2 uppercase tracking-wider">
                    Phone Number (Optional)
                  </label>
                  <div className="relative">
                    <LuPhone className="absolute left-3.5 top-3.5 text-[#806039] text-base" />
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="+91 98765 43210"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#5c4d45] mb-2 uppercase tracking-wider">
                    Inquiry Subject <span className="text-(--wine)">*</span>
                  </label>
                  <div className="relative">
                    <LuTag className="absolute left-3.5 top-3.5 text-[#806039] text-sm" />
                    <input
                      type="text"
                      name="subject"
                      value={formData.subject}
                      onChange={handleChange}
                      placeholder="e.g. Order Status, Sizing Inquiry"
                      required
                      className={fieldClass}
                    />
                  </div>
                </div>
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold text-[#5c4d45] mb-2 uppercase tracking-wider">
                  Your Message <span className="text-(--wine)">*</span>
                </label>
                <div className="relative">
                  <LuMessageSquare className="absolute left-3.5 top-4 text-[#806039] text-sm" />
                  <textarea
                    name="message"
                    rows="5"
                    value={formData.message}
                    onChange={handleChange}
                    placeholder="Describe your inquiry in detail..."
                    required
                    className={`${fieldClass} resize-none`}
                  />
                </div>
              </div>

              {/* Submit Button */}
              <motion.button
                type="submit"
                disabled={loading}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                className="cta w-full! mt-2! gap-3!"
              >
                {loading ? (
                  <InlineLoader>Sending message</InlineLoader>
                ) : (
                  <>
                    <LuSend className="w-5 h-5" />
                    <span>Submit & Send Message</span>
                  </>
                )}
              </motion.button>
            </form>
          )}
        </motion.div>

        {/* Store & Map Preview (RHS) */}
        <motion.div
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-5 flex flex-col gap-6"
        >
          {/* Store Image Container */}
          <div className={`${panelClass} p-5`}>
            <div className="relative rounded-lg overflow-hidden mb-4 group">
              <img
                src={photo(9)}
                alt="Folded silk sarees with woven gold patterns"
                className="w-full h-56 object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-linear-to-t from-[#260b11] via-[#260b11]/30 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center gap-2 text-white">
                <LuStore className="text-[#f2d39c] text-lg" />
                <span className="font-semibold text-base">Vastra Flagship Store</span>
              </div>
            </div>

            <div className="space-y-3 px-2 text-sm text-[#5c4d45]">
              <p className="leading-relaxed">
                Visit our physical store to experience our latest ethnic & modern fashion lines in person. Our tailoring experts are ready to assist you.
              </p>
              <div className="h-px bg-(--line) my-3" />
              <div className="flex flex-wrap gap-2 justify-between items-center text-xs text-[#69574d]">
                <span className="flex items-center gap-1.5"><LuMapPin className="text-(--wine) w-3.5 h-3.5" /> Varachha, Surat</span>
                <span className="flex items-center gap-1.5 text-(--wine) font-semibold"><LuClock className="w-3.5 h-3.5" /> Open Today till 8 PM</span>
              </div>
            </div>
          </div>

          {/* Embedded Interactive Map Card */}
          <div className={`${panelClass} p-3 h-64`}>
            <iframe
              title="Vastra Store Location Map"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d14878.694723048997!2d72.8427!3d21.2185!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be04e59045b36bd%3A0x6b3014a51e600551!2sVarachha%2C%20Surat%2C%20Gujarat!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin"
              width="100%"
              height="100%"
              className="rounded-lg border-0"
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </motion.div>

      </div>

      {/* ─── FREQUENTLY ASKED QUESTIONS ──────────────────────────────────── */}
      <div className={`${panelClass} p-6 sm:p-10`}>
        <div className="flex items-center gap-3 mb-8">
          <div className={iconClass}>
            <LuCircleHelp className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-(--wine)">Frequently Asked Questions</h2>
            <p className="text-[#69574d] text-xs sm:text-sm">Quick answers to common inquiries</p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={idx}
                className="border border-(--line) rounded-lg bg-(--paper) overflow-hidden"
              >
                <button
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                  className="w-full p-5 text-left flex justify-between items-center gap-4 font-semibold text-(--wine) hover:bg-[#f6eddd] text-sm sm:text-base transition-colors"
                >
                  <span>{item.q}</span>
                  <LuChevronDown
                    className={`w-5 h-5 text-(--wine) shrink-0 transition-transform duration-300 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="px-5 pb-5 text-[#69574d] text-xs sm:text-sm leading-relaxed border-t border-(--line) pt-3"
                    >
                      {item.a}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>


    </motion.div>
  );
}

export default Contacts;
