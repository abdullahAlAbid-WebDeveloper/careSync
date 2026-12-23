export default function Footer() {
  return (
    <footer className="border-t border-border/50 py-12 bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-20">
          <div>
            <h4 className="font-semibold mb-4">CareSync</h4>
            <p className="text-sm text-muted-foreground mb-6">
              Comprehensive appointment booking and payment system for healthcare providers
            </p>
            <div className="flex gap-3 text-sm text-muted-foreground">
              <a href="#" className="hover:underline">Privacy</a>
              <a href="#" className="hover:underline">Terms</a>
            </div>
          </div>

          <div>
            <h4 className="font-semibold mb-4">Product</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="#features" className="hover:underline">Features</a></li>
              <li><a href="#doctors" className="hover:underline">Find Specialists</a></li>
              <li><a href="#clinics" className="hover:underline">Clinics & Departments</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-semibold mb-4">Company</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="#about" className="hover:underline">About</a></li>
              <li><a href="#contact" className="hover:underline">Contact</a></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border/20 flex flex-col md:flex-row justify-between align-items-center text-xs text-muted-foreground">
          <p>2026 CareSync. All rights reserved.</p>
          <div className="flex gap-4">
            <a href="#" className="hover:underline">Twitter</a>
            <a href="#" className="hover:underline">LinkedIn</a>
            <a href="#" className="hover:underline">GitHub</a>
          </div>
        </div>
      </div>
    </footer>
  );
}