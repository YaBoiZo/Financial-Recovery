import React from 'react';

// Catches render errors in a single page so one broken tab never
// white-screens the whole app. Data in localStorage is unaffected.
export default class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { error: null };
    }

    static getDerivedStateFromError(error) {
        return { error };
    }

    componentDidCatch(error, info) {
        console.error('[ErrorBoundary]', error, info?.componentStack);
    }

    componentDidUpdate(prevProps) {
        // Reset when the user navigates to a different tab
        if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
            this.setState({ error: null });
        }
    }

    render() {
        if (this.state.error) {
            return (
                <div className="flex flex-col items-center justify-center min-h-[50vh] text-center px-6">
                    <div className="text-4xl mb-4">🛠️</div>
                    <h2 className="text-lg font-bold text-white mb-2">This page hit an unexpected error</h2>
                    <p className="text-sm text-slate-400 max-w-md mb-1">Your data is safe — it's stored locally and wasn't touched.</p>
                    <p className="text-xs text-slate-600 font-mono max-w-md mb-5 break-all">{String(this.state.error?.message || this.state.error)}</p>
                    <button
                        onClick={() => this.setState({ error: null })}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-medium rounded-xl transition-all">
                        Try Again
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}
