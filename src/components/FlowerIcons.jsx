import React, { useId } from 'react';

// Crisp, high-detail botanical flower SVG icons matching the glassmorphic design
export const FlowerIcon = ({ id, size = 38 }) => {
  const uid = useId().replace(/:/g, '');
  const gid = (name) => `${uid}-${name}`;

  switch (id) {
    case 'rose':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('rose-core')} cx="50%" cy="45%" r="50%">
              <stop offset="0%" stopColor="#FF4B4B" />
              <stop offset="60%" stopColor="#E01111" />
              <stop offset="100%" stopColor="#8A0000" />
            </radialGradient>
            <linearGradient id={gid('rose-leaf')} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#48C757" />
              <stop offset="100%" stopColor="#1C6B28" />
            </linearGradient>
            <linearGradient id={gid('rose-petal-rim')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFA3A3" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#FF1E1E" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M24 34 Q24 44 23 46" stroke="#257A33" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 35 Q17 40 13 38 Q18 34 23 34 Z" fill={`url(#${gid('rose-leaf')})`} />
          <path d="M24 35 Q31 39 35 37 Q30 33 25 34 Z" fill={`url(#${gid('rose-leaf')})`} />
          <ellipse cx="24" cy="22" rx="17" ry="15" fill={`url(#${gid('rose-core')})`} />
          <path d="M10 22 C10 12 18 8 24 8 C30 8 38 12 38 22 C38 31 30 34 24 34 C18 34 10 31 10 22 Z" fill="#D40E0E" />
          <path d="M12 21 C14 13 22 10 27 12 C32 14 36 18 35 24 C34 29 28 32 24 32 C18 32 13 27 12 21 Z" fill="#B30606" />
          <path d="M15 17 C18 12 27 11 31 15 C34 19 33 25 29 28 C25 31 19 29 17 25 C15 22 14 19 15 17 Z" fill="#E81717" />
          <path d="M18 16 Q24 13 29 17 Q32 21 28 25 Q23 27 19 24 Q16 20 18 16 Z" fill="#FF3333" />
          <path d="M21 18 Q24 16 26 18 Q27 21 25 22 Q23 23 22 21 Q21 19 23 18" stroke="#FFE0E0" strokeWidth="1.6" strokeLinecap="round" fill="none" />
          <path d="M14 19 C18 22 28 22 33 18" stroke={`url(#${gid('rose-petal-rim')})`} strokeWidth="1.2" fill="none" />
          <circle cx="24" cy="20" r="2.5" fill="#850202" />
        </svg>
      );

    case 'sakura':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('sakura-petal')} cx="50%" cy="80%" r="75%">
              <stop offset="0%" stopColor="#FF80AB" />
              <stop offset="60%" stopColor="#FFCDD2" />
              <stop offset="100%" stopColor="#FFF0F5" />
            </radialGradient>
          </defs>
          {[0, 72, 144, 216, 288].map((rot, i) => (
            <path
              key={i}
              d="M24 23 C19 16 17 9 21 7 C23 6 23.5 9 24 10 C24.5 9 25 6 27 7 C31 9 29 16 24 23 Z"
              fill={`url(#${gid('sakura-petal')})`}
              stroke="#F48FB1"
              strokeWidth="0.6"
              transform={`rotate(${rot} 24 24)`}
            />
          ))}
          {[0, 72, 144, 216, 288].map((rot, i) => (
            <line
              key={'st' + i}
              x1="24"
              y1="24"
              x2="24"
              y2="16"
              stroke="#AD1457"
              strokeWidth="0.9"
              transform={`rotate(${rot + 36} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="3.2" fill="#C2185B" />
          <circle cx="24" cy="24" r="1.4" fill="#FFD54F" />
        </svg>
      );

    case 'lotus':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('lotus-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FCE4EC" />
              <stop offset="55%" stopColor="#F48FB1" />
              <stop offset="100%" stopColor="#D81B60" />
            </linearGradient>
          </defs>
          <path d="M12 32 Q24 38 36 32" stroke="#2E7D32" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          {[-48, 48].map((rot, i) => (
            <path
              key={'out' + i}
              d="M24 32 Q16 20 24 10 Q32 20 24 32 Z"
              fill="#EC407A"
              transform={`rotate(${rot} 24 32)`}
            />
          ))}
          {[-24, 24].map((rot, i) => (
            <path
              key={'mid' + i}
              d="M24 32 Q16 19 24 8 Q32 19 24 32 Z"
              fill={`url(#${gid('lotus-petal')})`}
              transform={`rotate(${rot} 24 32)`}
            />
          ))}
          <path d="M24 32 Q16 17 24 6 Q32 17 24 32 Z" fill={`url(#${gid('lotus-petal')})`} stroke="#FFF0F5" strokeWidth="0.6" />
          <ellipse cx="24" cy="29" rx="5" ry="2.2" fill="#FDD835" />
        </svg>
      );

    case 'cosmos':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('cosmos-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FF80AB" />
              <stop offset="100%" stopColor="#C2185B" />
            </linearGradient>
          </defs>
          {[...Array(8)].map((_, i) => (
            <path
              key={i}
              d="M24 24 C19 16 18 8 22 7 L24 9 L26 7 C30 8 29 16 24 24 Z"
              fill={`url(#${gid('cosmos-petal')})`}
              transform={`rotate(${i * 45} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="5.5" fill="#FBC02D" />
          <circle cx="24" cy="24" r="2.6" fill="#E65100" />
        </svg>
      );

    case 'gerbera':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('gerb-center')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#5E2C04" />
              <stop offset="60%" stopColor="#C96800" />
              <stop offset="100%" stopColor="#FFA600" />
            </radialGradient>
            <linearGradient id={gid('gerb-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFAE19" />
              <stop offset="100%" stopColor="#E65100" />
            </linearGradient>
          </defs>
          {[...Array(18)].map((_, i) => (
            <ellipse
              key={i}
              cx="24"
              cy="11"
              rx="3.2"
              ry="10"
              fill={`url(#${gid('gerb-petal')})`}
              transform={`rotate(${i * 20} 24 24)`}
            />
          ))}
          {[...Array(14)].map((_, i) => (
            <ellipse
              key={'inner' + i}
              cx="24"
              cy="14"
              rx="2.4"
              ry="7.5"
              fill="#FFB300"
              transform={`rotate(${i * (360 / 14) + 10} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="7.5" fill={`url(#${gid('gerb-center')})`} />
          <circle cx="24" cy="24" r="4.5" fill="#421C00" />
          <circle cx="24" cy="24" r="2" fill="#2B1000" />
        </svg>
      );

    case 'daisy':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('daisy-center')} cx="45%" cy="40%" r="55%">
              <stop offset="0%" stopColor="#FFF176" />
              <stop offset="65%" stopColor="#FBC02D" />
              <stop offset="100%" stopColor="#E65100" />
            </radialGradient>
            <linearGradient id={gid('daisy-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="85%" stopColor="#F5F5F5" />
              <stop offset="100%" stopColor="#D9E2EC" />
            </linearGradient>
          </defs>
          {[...Array(14)].map((_, i) => (
            <g key={i} transform={`rotate(${i * (360 / 14)} 24 24)`}>
              <ellipse cx="24" cy="10" rx="4.2" ry="11.5" fill={`url(#${gid('daisy-petal')})`} />
              <path d="M24 6 L24 16" stroke="rgba(200, 215, 230, 0.5)" strokeWidth="0.8" />
            </g>
          ))}
          <circle cx="24" cy="24" r="8" fill={`url(#${gid('daisy-center')})`} />
          <circle cx="22" cy="22" r="1.2" fill="#E65100" opacity="0.6" />
          <circle cx="26" cy="23" r="1.1" fill="#E65100" opacity="0.6" />
          <circle cx="24" cy="26" r="1.2" fill="#E65100" opacity="0.6" />
          <circle cx="23" cy="24" r="1" fill="#FFE082" />
        </svg>
      );

    case 'lily':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('lily-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="70%" stopColor="#F7F9FA" />
              <stop offset="100%" stopColor="#E0ECDE" />
            </linearGradient>
          </defs>
          <path d="M24 32 Q24 45 22 46" stroke="#2E7D32" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M23 36 Q14 36 10 32 Q16 28 22 34 Z" fill="#388E3C" />
          <path d="M24 38 Q33 38 37 34 Q31 30 25 36 Z" fill="#388E3C" />
          {[0, 60, 120, 180, 240, 300].map((rot, i) => (
            <path
              key={i}
              d="M24 23 Q20 12 24 5 Q28 12 24 23 Z"
              fill={`url(#${gid('lily-petal')})`}
              stroke="#D3E0EA"
              strokeWidth="0.6"
              transform={`rotate(${rot} 24 23)`}
            />
          ))}
          <circle cx="24" cy="23" r="3.5" fill="#81C784" />
          <path d="M24 23 L21 16 M24 23 L27 16 M24 23 L24 14" stroke="#A1887F" strokeWidth="1" strokeLinecap="round" />
          <ellipse cx="21" cy="15" rx="1.4" ry="0.8" fill="#D84315" />
          <ellipse cx="27" cy="15" rx="1.4" ry="0.8" fill="#D84315" />
          <ellipse cx="24" cy="13" rx="1.4" ry="0.8" fill="#D84315" />
        </svg>
      );

    case 'dandelion':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('dand-grad')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFF59D" />
              <stop offset="50%" stopColor="#FDD835" />
              <stop offset="100%" stopColor="#F57F17" />
            </radialGradient>
          </defs>
          <path d="M24 30 Q24 45 23 46" stroke="#4CAF50" strokeWidth="2.5" strokeLinecap="round" />
          {[...Array(24)].map((_, i) => (
            <line
              key={i}
              x1="24"
              y1="22"
              x2="24"
              y2="7"
              stroke={`url(#${gid('dand-grad')})`}
              strokeWidth="1.6"
              strokeLinecap="round"
              transform={`rotate(${i * (360 / 24)} 24 22)`}
            />
          ))}
          {[...Array(16)].map((_, i) => (
            <line
              key={'mid' + i}
              x1="24"
              y1="22"
              x2="24"
              y2="12"
              stroke="#FFEE58"
              strokeWidth="2"
              strokeLinecap="round"
              transform={`rotate(${i * (360 / 16) + 11} 24 22)`}
            />
          ))}
          <circle cx="24" cy="22" r="5" fill="#FBC02D" />
          <circle cx="24" cy="22" r="2.5" fill="#E65100" />
        </svg>
      );

    case 'marigold':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('marigold-grad')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFD54F" />
              <stop offset="50%" stopColor="#FF9800" />
              <stop offset="100%" stopColor="#E65100" />
            </radialGradient>
          </defs>
          {[...Array(12)].map((_, i) => (
            <path
              key={'l1' + i}
              d="M24 24 Q18 10 24 8 Q30 10 24 24 Z"
              fill={`url(#${gid('marigold-grad')})`}
              transform={`rotate(${i * 30} 24 24)`}
            />
          ))}
          {[...Array(10)].map((_, i) => (
            <path
              key={'l2' + i}
              d="M24 24 Q20 13 24 11 Q28 13 24 24 Z"
              fill="#FFB300"
              transform={`rotate(${i * 36 + 15} 24 24)`}
            />
          ))}
          {[...Array(8)].map((_, i) => (
            <path
              key={'l3' + i}
              d="M24 24 Q21 16 24 14 Q27 16 24 24 Z"
              fill="#FF6F00"
              transform={`rotate(${i * 45 + 8} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="4.5" fill="#BF360C" />
          <circle cx="24" cy="24" r="2.5" fill="#FFE082" />
        </svg>
      );

    case 'sunflower':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('sun-center')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#3E2723" />
              <stop offset="70%" stopColor="#5D4037" />
              <stop offset="100%" stopColor="#8D6E63" />
            </radialGradient>
            <linearGradient id={gid('sun-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFEB3B" />
              <stop offset="100%" stopColor="#F57F17" />
            </linearGradient>
          </defs>
          {[...Array(16)].map((_, i) => (
            <path
              key={i}
              d="M24 24 Q20 10 24 6 Q28 10 24 24 Z"
              fill={`url(#${gid('sun-petal')})`}
              transform={`rotate(${i * (360 / 16)} 24 24)`}
            />
          ))}
          {[...Array(16)].map((_, i) => (
            <path
              key={'inner' + i}
              d="M24 24 Q21 13 24 9 Q27 13 24 24 Z"
              fill="#FFC107"
              transform={`rotate(${i * (360 / 16) + 11.25} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="9.5" fill={`url(#${gid('sun-center')})`} />
          <circle cx="24" cy="24" r="7" stroke="#6D4C41" strokeWidth="0.8" strokeDasharray="1.5 1.5" fill="none" />
          <circle cx="24" cy="24" r="4.5" stroke="#8D6E63" strokeWidth="0.8" strokeDasharray="1 1" fill="none" />
          <circle cx="24" cy="24" r="2" fill="#2E1810" />
        </svg>
      );

    case 'poppy':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('poppy-petal')} cx="50%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FF3D00" />
              <stop offset="65%" stopColor="#D50000" />
              <stop offset="100%" stopColor="#8A0000" />
            </radialGradient>
          </defs>
          <ellipse cx="24" cy="15" rx="14" ry="11" fill={`url(#${gid('poppy-petal')})`} />
          <ellipse cx="24" cy="31" rx="14" ry="11" fill={`url(#${gid('poppy-petal')})`} />
          <ellipse cx="15" cy="24" rx="11" ry="14" fill={`url(#${gid('poppy-petal')})`} />
          <ellipse cx="33" cy="24" rx="11" ry="14" fill={`url(#${gid('poppy-petal')})`} />
          <circle cx="24" cy="24" r="8" fill="#1A0505" />
          <circle cx="24" cy="24" r="5" fill="#3E2723" />
          <circle cx="24" cy="24" r="3.2" fill="#81C784" />
          <path d="M22 24 L26 24 M24 22 L24 26" stroke="#2E7D32" strokeWidth="0.8" />
        </svg>
      );

    case 'tulip':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('tulip-grad')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FF1744" />
              <stop offset="60%" stopColor="#D50000" />
              <stop offset="100%" stopColor="#7F0000" />
            </linearGradient>
            <linearGradient id={gid('tulip-rim')} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FF8A80" />
              <stop offset="100%" stopColor="#D50000" />
            </linearGradient>
          </defs>
          <path d="M24 33 Q24 45 23 46" stroke="#388E3C" strokeWidth="3" strokeLinecap="round" />
          <path d="M23 37 Q15 36 12 30 Q18 28 23 35 Z" fill="#4CAF50" />
          <ellipse cx="24" cy="19" rx="8" ry="13" fill="#B71C1C" />
          <path d="M14 17 Q17 6 23 20 Q19 32 14 26 Q12 21 14 17 Z" fill={`url(#${gid('tulip-grad')})`} />
          <path d="M34 17 Q31 6 25 20 Q29 32 34 26 Q36 21 34 17 Z" fill={`url(#${gid('tulip-grad')})`} />
          <ellipse cx="24" cy="22" rx="7.5" ry="11" fill={`url(#${gid('tulip-rim')})`} />
        </svg>
      );

    case 'carnation':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('carn-grad')} cx="50%" cy="40%" r="60%">
              <stop offset="0%" stopColor="#FF80AB" />
              <stop offset="60%" stopColor="#F50057" />
              <stop offset="100%" stopColor="#C51162" />
            </radialGradient>
          </defs>
          {[...Array(12)].map((_, i) => (
            <path
              key={i}
              d="M24 24 Q17 12 21 8 Q24 10 27 8 Q31 12 24 24 Z"
              fill={`url(#${gid('carn-grad')})`}
              stroke="#FF4081"
              strokeWidth="0.5"
              transform={`rotate(${i * 30} 24 24)`}
            />
          ))}
          {[...Array(8)].map((_, i) => (
            <path
              key={'in' + i}
              d="M24 24 Q19 15 22 12 Q24 13 26 12 Q29 15 24 24 Z"
              fill="#FF4081"
              transform={`rotate(${i * 45 + 20} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="3.5" fill="#880E4F" />
        </svg>
      );

    case 'clover':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('clover-leaf')} cx="50%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#81C784" />
              <stop offset="70%" stopColor="#388E3C" />
              <stop offset="100%" stopColor="#1B5E20" />
            </radialGradient>
          </defs>
          <path d="M24 25 Q24 45 28 46" stroke="#2E7D32" strokeWidth="2.5" strokeLinecap="round" />
          {[0, 90, 180, 270].map((rot, i) => (
            <path
              key={i}
              d="M24 24 C20 16 14 12 18 8 C22 4 24 13 24 16 C24 13 26 4 30 8 C34 12 28 16 24 24 Z"
              fill={`url(#${gid('clover-leaf')})`}
              stroke="#A5D6A7"
              strokeWidth="0.5"
              transform={`rotate(${rot} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="2.5" fill="#1B5E20" />
        </svg>
      );

    case 'hydrangea':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('hydr-floret')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#B3E5FC" />
              <stop offset="70%" stopColor="#4FC3F7" />
              <stop offset="100%" stopColor="#0288D1" />
            </radialGradient>
          </defs>
          {[
            { x: 18, y: 18 },
            { x: 30, y: 18 },
            { x: 24, y: 26 },
            { x: 16, y: 29 },
            { x: 32, y: 29 },
            { x: 24, y: 14 },
          ].map((pos, idx) => (
            <g key={idx} transform={`translate(${pos.x - 24}, ${pos.y - 24})`}>
              <ellipse cx="24" cy="20" rx="3.5" ry="2.2" fill={`url(#${gid('hydr-floret')})`} />
              <ellipse cx="24" cy="28" rx="3.5" ry="2.2" fill={`url(#${gid('hydr-floret')})`} />
              <ellipse cx="20" cy="24" rx="2.2" ry="3.5" fill={`url(#${gid('hydr-floret')})`} />
              <ellipse cx="28" cy="24" rx="2.2" ry="3.5" fill={`url(#${gid('hydr-floret')})`} />
              <circle cx="24" cy="24" r="1.2" fill="#E1F5FE" />
            </g>
          ))}
        </svg>
      );

    case 'chrysanthemum':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('chrys-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#F48FB1" />
              <stop offset="100%" stopColor="#AD1457" />
            </linearGradient>
          </defs>
          {[...Array(20)].map((_, i) => (
            <ellipse
              key={i}
              cx="24"
              cy="10"
              rx="2.2"
              ry="11"
              fill={`url(#${gid('chrys-petal')})`}
              transform={`rotate(${i * 18} 24 24)`}
            />
          ))}
          {[...Array(16)].map((_, i) => (
            <ellipse
              key={'in' + i}
              cx="24"
              cy="14"
              rx="1.8"
              ry="8"
              fill="#EC407A"
              transform={`rotate(${i * 22.5 + 9} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="5" fill="#FDD835" />
          <circle cx="24" cy="24" r="2" fill="#F57F17" />
        </svg>
      );

    case 'alstroemeria':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('alstro-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFCCBC" />
              <stop offset="70%" stopColor="#FF8A65" />
              <stop offset="100%" stopColor="#E64A19" />
            </linearGradient>
          </defs>
          {[0, 60, 120, 180, 240, 300].map((rot, i) => (
            <g key={i} transform={`rotate(${rot} 24 24)`}>
              <path d="M24 24 Q19 12 24 6 Q29 12 24 24 Z" fill={`url(#${gid('alstro-petal')})`} />
              {i < 3 && <circle cx="24" cy="14" r="0.8" fill="#5D4037" />}
              {i < 3 && <circle cx="23" cy="11" r="0.7" fill="#5D4037" />}
              {i < 3 && <circle cx="25" cy="12" r="0.7" fill="#5D4037" />}
            </g>
          ))}
          <circle cx="24" cy="24" r="3.5" fill="#FFE082" />
        </svg>
      );

    case 'petunia':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('pet-grad')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#4A148C" />
              <stop offset="40%" stopColor="#7B1FA2" />
              <stop offset="85%" stopColor="#AB47BC" />
              <stop offset="100%" stopColor="#CE93D8" />
            </radialGradient>
          </defs>
          <path
            d="M24 7 Q34 6 38 15 Q43 25 36 34 Q28 41 20 40 Q10 39 7 30 Q4 20 12 11 Q17 6 24 7 Z"
            fill={`url(#${gid('pet-grad')})`}
          />
          {[0, 72, 144, 216, 288].map((rot, i) => (
            <line
              key={i}
              x1="24"
              y1="24"
              x2="24"
              y2="10"
              stroke="#311B92"
              strokeWidth="1.2"
              transform={`rotate(${rot} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="4.5" fill="#210535" />
          <circle cx="24" cy="24" r="2" fill="#E1BEE7" />
        </svg>
      );

    case 'pansy':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <ellipse cx="18" cy="15" rx="9" ry="8" fill="#311B92" />
          <ellipse cx="30" cy="15" rx="9" ry="8" fill="#311B92" />
          <ellipse cx="14" cy="26" rx="8" ry="9" fill="#512DA8" />
          <ellipse cx="34" cy="26" rx="8" ry="9" fill="#512DA8" />
          <ellipse cx="24" cy="32" rx="11" ry="10" fill="#FFD600" />
          <path d="M24 24 Q18 20 16 26 Q24 28 24 24 Z" fill="#21004A" />
          <path d="M24 24 Q30 20 32 26 Q24 28 24 24 Z" fill="#21004A" />
          <path d="M24 25 Q20 34 24 36 Q28 34 24 25 Z" fill="#21004A" />
          <circle cx="24" cy="24" r="2.2" fill="#FFAB00" />
          <circle cx="24" cy="24" r="1" fill="#FFFFFF" />
        </svg>
      );

    case 'geranium':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('geran-grad')} cx="50%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#FF5252" />
              <stop offset="65%" stopColor="#FF1744" />
              <stop offset="100%" stopColor="#C51162" />
            </radialGradient>
          </defs>
          {[0, 72, 144, 216, 288].map((rot, i) => (
            <ellipse
              key={i}
              cx="24"
              cy="14"
              rx="6"
              ry="9"
              fill={`url(#${gid('geran-grad')})`}
              stroke="#D50000"
              strokeWidth="0.5"
              transform={`rotate(${rot} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="4" fill="#B71C1C" />
          <circle cx="24" cy="24" r="2" fill="#FFEB3B" />
        </svg>
      );

    case 'daffodil':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <linearGradient id={gid('daff-petal')} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FFF9C4" />
              <stop offset="100%" stopColor="#FFF176" />
            </linearGradient>
            <radialGradient id={gid('daff-cup')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFD54F" />
              <stop offset="70%" stopColor="#FF9800" />
              <stop offset="100%" stopColor="#F57F17" />
            </radialGradient>
          </defs>
          {[0, 60, 120, 180, 240, 300].map((rot, i) => (
            <path
              key={i}
              d="M24 24 Q18 12 24 6 Q30 12 24 24 Z"
              fill={`url(#${gid('daff-petal')})`}
              transform={`rotate(${rot} 24 24)`}
            />
          ))}
          <circle cx="24" cy="24" r="7.5" fill={`url(#${gid('daff-cup')})`} stroke="#E65100" strokeWidth="0.8" />
          <circle cx="24" cy="24" r="4.5" fill="#E65100" />
          <circle cx="24" cy="24" r="2" fill="#FFF59D" />
        </svg>
      );

    case 'mixed':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
          <defs>
            <radialGradient id={gid('mix-rose')} cx="50%" cy="45%" r="50%">
              <stop offset="0%" stopColor="#FF5252" />
              <stop offset="100%" stopColor="#C62828" />
            </radialGradient>
            <radialGradient id={gid('mix-sun')} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFF176" />
              <stop offset="100%" stopColor="#F57F17" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="28" r="8" fill={`url(#${gid('mix-sun')})`} />
          <circle cx="32" cy="28" r="3.5" fill="#5D4037" />
          <circle cx="16" cy="28" r="7.5" fill="#FFFFFF" stroke="#CFD8DC" strokeWidth="0.5" />
          <circle cx="16" cy="28" r="3" fill="#FBC02D" />
          <circle cx="24" cy="16" r="9" fill={`url(#${gid('mix-rose')})`} />
          <path d="M22 14 Q24 12 26 14 Q27 17 24 18" stroke="#FFCDD2" strokeWidth="1" strokeLinecap="round" fill="none" />
          <path d="M24 33 Q24 44 23 46" stroke="#2E7D32" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};
