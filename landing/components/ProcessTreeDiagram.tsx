export function ProcessTreeDiagram() {
  return (
    <figure className="border border-hair bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hair pb-3">
        <span className="font-mono text-xs uppercase tracking-wider text-accent-text">
          Architecture // Root Process Tree
        </span>
        <span className="font-mono text-xs text-mute">
          1 direct engineer → 3 core service pillars
        </span>
      </div>

      <div className="mt-5 overflow-x-auto">
        <svg
          viewBox="0 0 760 220"
          className="w-full min-w-[540px] h-auto"
          role="img"
          aria-label="Process Zero architecture diagram showing proc0 spawning proc0/sec, proc0/net, and proc0/sys"
        >
          {/* Root box */}
          <rect
            x="265"
            y="10"
            width="230"
            height="58"
            fill="#0B0F17"
            stroke="#00E5FF"
            strokeWidth="1.5"
          />
          <circle cx="295" cy="39" r="10" stroke="#00E5FF" strokeWidth="3" fill="none" />
          <text
            x="320"
            y="34"
            fill="#F8FAFC"
            fontFamily="var(--font-jetbrains-mono), monospace"
            fontSize="16"
            fontWeight="600"
          >
            proc0 (pid:0)
          </text>
          <text
            x="320"
            y="53"
            fill="#94A3B8"
            fontFamily="var(--font-inter), sans-serif"
            fontSize="12"
          >
            Direct Solo Operator · I-81 NY
          </text>

          {/* Orthogonal bus lines */}
          <path
            d="M380 68 V104 M130 104 H630 M130 104 V132 M380 104 V132 M630 104 V132"
            stroke="#00E5FF"
            strokeWidth="1.5"
            fill="none"
          />
          <rect x="125" y="127" width="10" height="10" fill="#00E5FF" />
          <rect x="375" y="127" width="10" height="10" fill="#00E5FF" />
          <rect x="625" y="127" width="10" height="10" fill="#00E5FF" />

          {/* Child 1: proc0/sec */}
          <rect
            x="20"
            y="137"
            width="220"
            height="72"
            fill="#0B0F17"
            stroke="#1E293B"
            strokeWidth="1.5"
          />
          <text
            x="36"
            y="162"
            fill="#7DF9FF"
            fontFamily="var(--font-jetbrains-mono), monospace"
            fontSize="14"
            fontWeight="600"
          >
            proc0/sec
          </text>
          <text
            x="36"
            y="182"
            fill="#F8FAFC"
            fontFamily="var(--font-space-grotesk), sans-serif"
            fontSize="13"
            fontWeight="600"
          >
            Cybersecurity &amp; Readiness
          </text>
          <text
            x="36"
            y="198"
            fill="#94A3B8"
            fontFamily="var(--font-inter), sans-serif"
            fontSize="11.5"
          >
            MFA · EDR/MDR · Backups · Forms
          </text>

          {/* Child 2: proc0/net */}
          <rect
            x="270"
            y="137"
            width="220"
            height="72"
            fill="#0B0F17"
            stroke="#1E293B"
            strokeWidth="1.5"
          />
          <text
            x="286"
            y="162"
            fill="#7DF9FF"
            fontFamily="var(--font-jetbrains-mono), monospace"
            fontSize="14"
            fontWeight="600"
          >
            proc0/net
          </text>
          <text
            x="286"
            y="182"
            fill="#F8FAFC"
            fontFamily="var(--font-space-grotesk), sans-serif"
            fontSize="13"
            fontWeight="600"
          >
            Networking &amp; On-Site IT
          </text>
          <text
            x="286"
            y="198"
            fill="#94A3B8"
            fontFamily="var(--font-inter), sans-serif"
            fontSize="11.5"
          >
            Wi-Fi · Firewalls · PCs · Printers
          </text>

          {/* Child 3: proc0/sys */}
          <rect
            x="520"
            y="137"
            width="220"
            height="72"
            fill="#0B0F17"
            stroke="#1E293B"
            strokeWidth="1.5"
          />
          <text
            x="536"
            y="162"
            fill="#7DF9FF"
            fontFamily="var(--font-jetbrains-mono), monospace"
            fontSize="14"
            fontWeight="600"
          >
            proc0/sys
          </text>
          <text
            x="536"
            y="182"
            fill="#F8FAFC"
            fontFamily="var(--font-space-grotesk), sans-serif"
            fontSize="13"
            fontWeight="600"
          >
            Web, DNS &amp; Cloud Systems
          </text>
          <text
            x="536"
            y="198"
            fill="#94A3B8"
            fontFamily="var(--font-inter), sans-serif"
            fontSize="11.5"
          >
            Hosting · SSL · Updates · Scripts
          </text>
        </svg>
      </div>
    </figure>
  );
}
