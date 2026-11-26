'use client';

import React, { useState } from 'react';
import { Github, Info } from 'lucide-react';

const REPO_URL = 'https://github.com/Ferannn-TDE/siue-campus-routing';

export default function Header() {
  const [showInfo, setShowInfo] = useState(false);

  return (
    <header className="bg-siue-red text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
              <span className="text-siue-red font-bold text-xl">e</span>
            </div>
            <div>
              <h1 className="text-xl font-bold">SIUE Campus Router</h1>
              <p className="text-red-200 text-sm">Algorithm Visualizer</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowInfo(true)}
              className="p-2 hover:bg-red-700 rounded-lg transition-colors"
              title="About this project"
              aria-label="About this project"
            >
              <Info size={20} />
            </button>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="p-2 hover:bg-red-700 rounded-lg transition-colors"
              title="View on GitHub"
              aria-label="View on GitHub"
            >
              <Github size={20} />
            </a>
          </div>
        </div>
      </div>

      {showInfo && (
        <div
          className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInfo(false);
          }}
        >
          <div className="bg-white text-gray-900 rounded-xl max-w-lg w-full p-6 shadow-2xl">
            <h2 className="text-xl font-bold mb-4">About This Project</h2>
            <div className="space-y-3 text-sm text-gray-600">
              <p>
                This project compares two shortest-path algorithms for routing between
                buildings on the SIUE campus:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><strong>Dijkstra&apos;s Algorithm</strong>: single-source, greedy</li>
                <li><strong>Floyd-Warshall</strong>: all-pairs, dynamic programming</li>
              </ul>
              <p>
                The campus is modeled as a weighted graph: 57 buildings are nodes and
                walkways are edges weighted by walking distance. Routes can also account
                for wheelchair access, stairs, and rush-hour crowding.
              </p>
              <div className="pt-3 border-t border-gray-200">
                <p className="text-xs text-gray-500">
                  Team project by Frank Wember, Oluwaferanmi Odedairo, and Shayne Tieman ·
                  Southern Illinois University Edwardsville
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowInfo(false)}
              className="mt-4 w-full bg-siue-red text-white py-2 rounded-lg hover:bg-red-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
