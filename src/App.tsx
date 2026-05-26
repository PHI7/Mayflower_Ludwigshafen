/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, useState, useMemo, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { 
  OrbitControls, 
  PerspectiveCamera, 
  Environment, 
  Float, 
  Edges,
  Sparkles,
  ContactShadows,
  CubeCamera
} from '@react-three/drei';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'motion/react';
import { Info, Maximize2, RotateCcw, Globe } from 'lucide-react';
import { PlatonicDodecahedronGeometry } from './geometry';

// Type for our sculpture nodes
interface PolyNodeProps {
  position: [number, number, number];
  rotation: [number, number, number];
  scale?: number;
  type: 'mirror' | 'steel' | 'mixed';
  envMap?: THREE.Texture;
}

const REFLECTION_LAYER = 1;

const PolyNode: React.FC<PolyNodeProps> = ({ position, rotation, scale = 1, type, envMap }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const geometry = PlatonicDodecahedronGeometry();
  
  const materialProps = useMemo(() => {
    switch (type) {
      case 'mirror':
        return {
          metalness: 1,
          roughness: 0,
          color: '#ffffff',
          envMap: envMap || null,
          envMapIntensity: 5,
        };
      case 'steel':
        return {
          metalness: 0.9,
          roughness: 0.3,
          color: '#888888',
          envMap: envMap || null,
          envMapIntensity: 1,
        };
      default:
        return {
          metalness: 0.9,
          roughness: 0.1,
          color: '#aaaaaa',
          envMap: envMap || null,
        };
    }
  }, [type, envMap]);

  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} ref={meshRef}>
        <meshStandardMaterial {...materialProps} />
        <Edges
          linewidth={0.5}
          scale={1}
          threshold={15}
          color="#ffffff"
          opacity={0.2}
          transparent
        />
      </mesh>
      
      <Sparkles count={10} scale={2} size={0.5} speed={0.4} opacity={0.2} color="#ffffff" />
    </group>
  );
};

const PlatonicBackground = ({ hasInteracted }: { hasInteracted: boolean }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      // Very slow background drift
      groupRef.current.rotation.y += 0.0005;
    }
  });

  const solids = useMemo(() => [
    { geometry: new THREE.IcosahedronGeometry(1.2), color: '#d62828', radius: 15, speed: 0.8, phase: 0 }, // Miró Red
    { geometry: new THREE.BoxGeometry(1.5, 1.5, 1.5), color: '#00308f', radius: 18, speed: 0.6, phase: Math.PI / 2 }, // Miró Blue
    { geometry: new THREE.DodecahedronGeometry(1.4), color: '#f4d03f', radius: 22, speed: 0.4, phase: Math.PI }, // Miró Yellow
    { geometry: new THREE.TetrahedronGeometry(1.6), color: '#008d46', radius: 20, speed: 0.7, phase: Math.PI * 1.5 }, // Miró Green
    { geometry: new THREE.OctahedronGeometry(1.3), color: '#c70035', radius: 25, speed: 0.5, phase: Math.PI * 0.7 }, // Cardinal Red 2
  ], []);

  return (
    <group ref={groupRef}>
      {solids.map((s, i) => (
        <group key={i} onUpdate={(self) => {
          // Calculate orbital position - slows down if interacted
          const speedFactor = hasInteracted ? 0.2 : 1.0;
          const time = Date.now() * 0.001 * s.speed * speedFactor;
          self.position.x = Math.cos(time + s.phase) * s.radius;
          self.position.z = Math.sin(time + s.phase) * s.radius;
          self.position.y = Math.sin(time * 0.5 + s.phase) * (s.radius * 0.3);
        }}>
          <Float speed={2} rotationIntensity={2} floatIntensity={1}>
            <mesh 
              geometry={s.geometry} 
              onUpdate={(self) => {
                self.layers.set(REFLECTION_LAYER);
              }}
            >
              <meshStandardMaterial 
                color={s.color} 
                emissive={s.color} 
                emissiveIntensity={10} 
                roughness={0} 
                metalness={0.5}
              />
              <pointLight color={s.color} intensity={15} distance={30} />
            </mesh>
          </Float>
        </group>
      ))}
    </group>
  );
};

const Sculpture = ({ envMap }: { envMap?: THREE.Texture }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += 0.002;
    }
  });

  return (
    <group ref={groupRef}>
      <PolyNode 
        position={[0, 1.5, 0]} 
        rotation={[0, 0, 0]} 
        type="mirror" 
        scale={1.1}
        envMap={envMap}
      />
      <PolyNode 
        position={[-1.2, -1, 0.5]} 
        rotation={[Math.PI / 4, Math.PI / 6, 0]} 
        type="steel" 
        scale={1}
        envMap={envMap}
      />
      <PolyNode 
        position={[1.2, -1, -0.5]} 
        rotation={[-Math.PI / 8, -Math.PI / 4, 0]} 
        type="mirror" 
        scale={0.9}
        envMap={envMap}
      />
      <Sparkles count={50} scale={8} size={1} speed={0.1} opacity={0.05} />
    </group>
  );
};

interface SceneProps {
  hasInteracted: boolean;
}

const Scene: React.FC<SceneProps> = ({ hasInteracted }) => {
  const { camera } = useThree();
  const cubeCameraRef = useRef<THREE.CubeCamera>(null);

  useFrame(() => {
    if (cubeCameraRef.current) {
      cubeCameraRef.current.children.forEach((cam) => {
        if (cam instanceof THREE.Camera) {
          cam.layers.enable(REFLECTION_LAYER);
        }
      });
    }

    // New logic: visibly orbit until interaction, then retreat to reflections
    const targetDir = new THREE.Vector3(0, 0, -1);
    const cameraDir = new THREE.Vector3();
    camera.getWorldDirection(cameraDir);
    const alignment = cameraDir.dot(targetDir);
    
    // Reveal if idle OR if focused (aligned)
    if (!hasInteracted || alignment > 0.97) {
      camera.layers.enable(REFLECTION_LAYER);
    } else {
      camera.layers.disable(REFLECTION_LAYER);
    }
  });

  useEffect(() => {
    camera.layers.enable(0);
  }, [camera]);

  return (
    <>
      <Environment preset="night" />
      <CubeCamera ref={cubeCameraRef} resolution={256} frames={Infinity} near={1} far={1000}>
        {(texture) => (
          <>
            <group onUpdate={(self) => { 
              self.traverse(obj => {
                if (obj instanceof THREE.Mesh) obj.layers.set(REFLECTION_LAYER);
              });
            }}>
              <PlatonicBackground hasInteracted={hasInteracted} />
            </group>
            <Float speed={1.5} rotationIntensity={0.5} floatIntensity={0.5}>
              <Sculpture envMap={texture} />
            </Float>
          </>
        )}
      </CubeCamera>
      <ContactShadows opacity={0.2} scale={20} blur={3} far={4.5} />
    </>
  );
};

const detectWebGL = (): boolean => {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
};

export default function App() {
  const [rotated, setRotated] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [webGLAvailable] = useState<boolean>(() => detectWebGL());

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable full-screen mode: ${err.message}`);
      });
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleInteraction = () => {
    setRotated(true);
    setHasInteracted(true);
  };

  if (!webGLAvailable) {
    return (
      <div className="fixed inset-0 w-full h-full bg-[#0F0F0F] text-[#E5E5E5] flex flex-col items-center justify-center px-6 font-sans select-none">
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '60px 60px' }}
        />
        <div className="relative z-10 max-w-xl w-full text-center flex flex-col items-center">
          <img
            src="/favicon.png"
            alt="Cardinal Contor"
            className="w-20 h-20 md:w-24 md:h-24 mb-8 opacity-90"
          />
          <span className="text-[10px] md:text-[11px] tracking-[0.4em] uppercase opacity-60 mb-2 font-medium">
            Cardinal Contor
          </span>
          <h1 className="text-3xl md:text-5xl font-bold tracking-tighter text-[#c70035] mb-6">
            Summer Greetings
          </h1>
          <div className="h-[1px] w-10 bg-white/20 mb-8" />
          <p className="text-sm md:text-base font-light leading-relaxed text-white/70 mb-8">
            This greeting card is rendered in 3D and needs WebGL with hardware
            acceleration. Your browser currently can&rsquo;t create a WebGL context.
          </p>
          <div className="text-left text-[11px] md:text-xs tracking-wide text-white/60 leading-relaxed border border-white/10 rounded-sm p-5 md:p-6 bg-white/[0.02]">
            <p className="uppercase tracking-[0.3em] text-white/40 text-[10px] mb-3">
              To view the card
            </p>
            <ol className="list-decimal list-inside space-y-1.5">
              <li>
                Open <span className="text-white/80">chrome://settings/system</span>
              </li>
              <li>
                Enable <span className="text-white/80">&ldquo;Use hardware acceleration when available&rdquo;</span>
              </li>
              <li>Relaunch Chrome and reload this page</li>
            </ol>
            <p className="mt-4 text-white/40">
              Or open this page in Safari, Firefox, or on a mobile device.
            </p>
          </div>
          <p className="mt-10 text-[9px] md:text-[10px] tracking-[0.3em] uppercase opacity-30">
            Rhine-Neckar 2026 &middot; A Tribute to Tom&aacute;s Saraceno
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 w-full h-full bg-[#0F0F0F] text-[#E5E5E5] flex flex-col overflow-hidden font-sans select-none touch-none">
      {/* Background Grid Decor - extremely subtle */}
      <div 
        className="absolute inset-0 opacity-[0.03] pointer-events-none" 
        style={{ backgroundImage: 'radial-gradient(#ffffff 1px, transparent 1px)', backgroundSize: '60px 60px' }}
      />

      <AnimatePresence>
        {hasInteracted && (
          <>
            {/* Header - Minimalist Editorial Style */}
            <header className="absolute top-0 left-0 w-full p-6 md:p-12 flex justify-between items-start z-20 pointer-events-none">
              <div className="flex flex-col pointer-events-auto">
                <motion.span 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 0.6, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-[10px] md:text-[11px] tracking-[0.4em] uppercase mb-1 font-medium"
                >
                  <a 
                    href="https://cardinalcontor.com" 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="hover:text-[#c70035] transition-colors duration-300 pointer-events-auto inline-flex items-center gap-1"
                  >
                    Cardinal Contor ↗
                  </a>
                </motion.span>
                <motion.h1 
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-2xl md:text-4xl font-bold tracking-tighter text-[#c70035]"
                >
                  Summer Greetings
                </motion.h1>
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: '40px' }}
                  exit={{ width: 0 }}
                  className="h-[1px] bg-white/20 mt-4"
                />
              </div>
              
              <div className="text-right pointer-events-auto max-w-[150px] md:max-w-xs">
                <motion.p 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 0.9, x: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-sm md:text-lg font-light leading-snug text-white/80"
                >
                  Cantor's Discovery:<br/>There are infinite infinities. 
                </motion.p>
              </div>
            </header>

            {/* Artist Side Rail - Mentioning Saraceno */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute bottom-12 left-6 md:left-12 z-20 hidden sm:block"
            >
              <div className="vertical-text text-[9px] tracking-[0.6em] uppercase opacity-20 h-32 md:h-48 border-r border-white/5 pr-4 flex items-center justify-end">
                A Tribute to Tomás Saraceno
              </div>
            </motion.div>

            {/* Fullscreen Button */}
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              whileHover={{ opacity: 1 }}
              onClick={toggleFullscreen}
              className="absolute top-6 right-6 md:top-12 md:right-12 z-50 p-2 rounded-full border border-white/10 hover:bg-white/5 transition-all pointer-events-auto"
              title="Toggle Fullscreen"
            >
              <Maximize2 size={16} className={isFullscreen ? "rotate-45" : ""} />
            </motion.button>

            {/* Bottom Right - Small Meta Note */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute bottom-12 right-6 md:right-12 z-20 text-right opacity-30 select-none pb-safe"
            >
              <p className="text-[9px] md:text-[10px] tracking-[0.3em] uppercase">Rhine-Neckar 2026</p>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Main Viewport */}
      <main className="flex-1 relative cursor-grab active:cursor-grabbing z-10 w-full h-full">
        <Canvas shadows dpr={[1, 2]}>
          <PerspectiveCamera makeDefault position={[0, 0, 10]} fov={35} />
          <Suspense fallback={null}>
            <Scene hasInteracted={hasInteracted} />
          </Suspense>
          <OrbitControls 
            enablePan={false}
            minDistance={4}
            maxDistance={15}
            autoRotate={!rotated}
            autoRotateSpeed={0.5}
            onStart={handleInteraction}
          />
        </Canvas>
      </main>

      {/* Aesthetic Footer Line */}
      <footer className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent z-10" />
    </div>
  );
}
