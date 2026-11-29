import React from 'react';
import { Website, Legal } from './app.jsx';
import { CityPage, HubPage, AreasPage, PricingPage, AboutPage, FaqPage, BookPage, OccasionPage, NotFoundPage } from './pages.jsx';

export function RouteView({ route }) {
  switch (route.type) {
    case 'home': return <Website />;
    case 'privacy': return <Legal privacy />;
    case 'terms': return <Legal />;
    case 'city':
    case 'dc': return <CityPage route={route} />;
    case 'hub': return <HubPage route={route} />;
    case 'areas': return <AreasPage route={route} />;
    case 'pricing': return <PricingPage route={route} />;
    case 'about': return <AboutPage route={route} />;
    case 'faq': return <FaqPage route={route} />;
    case 'book': return <BookPage route={route} />;
    case 'occasion': return <OccasionPage route={route} />;
    default: return <NotFoundPage />;
  }
}
