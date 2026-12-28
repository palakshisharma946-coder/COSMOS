import { Component } from 'react';

export default class SpaceErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error('[COSMOS 3D] Rendering error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="cosmos-error-screen" role="alert">
          <p>WebGL could not be initialized on this device.</p>
          <p style={{ opacity: 0.55, fontSize: 10 }}>
            Please enable hardware acceleration or try a modern browser.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

