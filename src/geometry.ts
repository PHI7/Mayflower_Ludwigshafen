import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js';

/**
 * Regular Dodecahedron vertices: 
 * (±1, ±1, ±1)
 * (0, ±1/φ, ±φ)
 * (±1/φ, ±φ, 0)
 * (±φ, 0, ±1/φ)
 * where φ is the golden ratio (~1.618)
 */
export const getDodecahedronVertices = () => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const invPhi = 1 / phi;
  const vertices: THREE.Vector3[] = [];

  const add = (x: number, y: number, z: number) => {
    vertices.push(new THREE.Vector3(x, y, z));
  };

  // (±1, ±1, ±1)
  const signs = [1, -1];
  signs.forEach(sx => {
    signs.forEach(sy => {
      signs.forEach(sz => {
        add(sx, sy, sz);
      });
    });
  });

  // (0, ±1/phi, ±phi)
  signs.forEach(sy => {
    signs.forEach(sz => {
      add(0, sy * invPhi, sz * phi);
    });
  });

  // (±1/phi, ±phi, 0)
  signs.forEach(sx => {
    signs.forEach(sy => {
      add(sx * invPhi, sy * phi, 0);
    });
  });

  // (±phi, 0, ±1/phi)
  signs.forEach(sx => {
    signs.forEach(sz => {
      add(sx * phi, 0, sz * invPhi);
    });
  });

  return vertices;
};

export const PlatonicDodecahedronGeometry = () => {
  const vertices = useMemo(() => getDodecahedronVertices(), []);
  const geometry = useMemo(() => new ConvexGeometry(vertices), [vertices]);
  return geometry;
};
