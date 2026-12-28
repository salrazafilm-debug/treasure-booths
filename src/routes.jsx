import React from 'react';
import { HomeCurtain } from './Curtain.jsx';
import { CardHub } from './CardHub.jsx';
import { Website, Legal } from './app.jsx';
import { PrivateApp } from './private.jsx';
import { CityPage, HubPage, AreasPage, PricingPage, AboutPage, FaqPage, BookPage, OccasionPage, NotFoundPage } from './pages.jsx';

export function RouteView({ route }) {
  return <>
    {route.type !== 'contract' && <HomeCurtain/>}
    <Page route={route}/>
  </>;
}

function Page({route}) {
  switch (route.type) {
    case 'cardHub': return <CardHub />;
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
    case 'admin': return <PrivateApp kind="admin" />;
    case 'contract': return <PrivateApp kind="contract" />;
    default: return <NotFoundPage />;
  }
}
