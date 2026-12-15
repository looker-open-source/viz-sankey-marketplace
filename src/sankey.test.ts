/**
 * @jest-environment jsdom
 */

import {describe, expect, it, jest, beforeEach} from '@jest/globals';
import {vis} from './sankey';

describe('Sankey Visualization', () => {
  let element: HTMLElement;

  beforeEach(() => {
    document.body.innerHTML = '';
    element = document.createElement('div');
    // Set mock dimensions for jsdom
    Object.defineProperty(element, 'clientWidth', {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(element, 'clientHeight', {
      value: 600,
      configurable: true,
    });
    document.body.appendChild(element);
  });

  describe('create()', () => {
    it('should initialize svg element and not inject CSS opacity transitions', () => {
      vis.create(element, {});
      expect(element.querySelector('svg')).not.toBeNull();
      expect(element.innerHTML).not.toContain('transition: 0.5s opacity');
    });
  });

  describe('updateAsync() and doneRendering callback', () => {
    const validQueryResponse: any = {
      data: [],
      pivots: [],
      fields: {
        pivots: [],
        dimensions: [
          {name: 'dim1', label: 'Dim 1'},
          {name: 'dim2', label: 'Dim 2'},
        ],
        dimension_like: [
          {name: 'dim1', label: 'Dim 1'},
          {name: 'dim2', label: 'Dim 2'},
        ],
        measures: [{name: 'm1', label: 'Measure 1', value_format: '#,##0'}],
        measure_like: [{name: 'm1', label: 'Measure 1', value_format: '#,##0'}],
      },
    };

    const validData = [
      {
        dim1: {value: 'Stage A'},
        dim2: {value: 'Stage B'},
        m1: {value: 100},
      },
    ];

    it('should call doneRendering when rendering completes successfully', () => {
      vis.create(element, {});
      const doneRendering = jest.fn();

      vis.updateAsync!(
        validData,
        element,
        {},
        validQueryResponse,
        undefined,
        doneRendering
      );

      expect(doneRendering).toHaveBeenCalledTimes(1);
      expect(element.querySelectorAll('path.link').length).toBeGreaterThan(0);
    });

    it('should call doneRendering when handleErrors fails (defensive execution)', () => {
      vis.create(element, {});
      const doneRendering = jest.fn();
      const invalidQueryResponse: any = {
        data: [],
        pivots: [],
        fields: {
          pivots: [],
          dimension_like: [{name: 'dim1'}], // Missing 2nd dimension
          measure_like: [{name: 'm1'}],
        },
      };

      vis.updateAsync!(
        [],
        element,
        {},
        invalidQueryResponse,
        undefined,
        doneRendering
      );

      expect(doneRendering).toHaveBeenCalledTimes(1);
    });

    it('should call doneRendering when container size is 0', () => {
      vis.create(element, {});
      Object.defineProperty(element, 'clientWidth', {
        value: 0,
        configurable: true,
      });
      Object.defineProperty(element, 'clientHeight', {
        value: 0,
        configurable: true,
      });

      const doneRendering = jest.fn();
      vis.updateAsync!(
        validData,
        element,
        {},
        validQueryResponse,
        undefined,
        doneRendering
      );

      expect(doneRendering).toHaveBeenCalledTimes(1);
    });

    it('should NOT prepend M-10,-10 MoveTo prefix to link SVG paths', () => {
      vis.create(element, {});
      const doneRendering = jest.fn();

      vis.updateAsync!(
        validData,
        element,
        {},
        validQueryResponse,
        undefined,
        doneRendering
      );

      const linkPaths = element.querySelectorAll('path.link');
      expect(linkPaths.length).toBeGreaterThan(0);
      linkPaths.forEach(pathElement => {
        const d = pathElement.getAttribute('d') || '';
        expect(d).not.toContain('M-10,-10');
        expect(d.startsWith('M')).toBe(true);
      });
    });

    it('should handle missing or null data rows gracefully without throwing', () => {
      vis.create(element, {});
      const doneRendering = jest.fn();
      const nullData = [
        {
          dim1: {value: null},
          dim2: {value: null},
          m1: {value: null},
        },
      ];

      expect(() => {
        vis.updateAsync!(
          nullData,
          element,
          {show_null_points: true},
          validQueryResponse,
          undefined,
          doneRendering
        );
      }).not.toThrow();

      expect(doneRendering).toHaveBeenCalledTimes(1);
    });

    it('should render when measures is empty and a table calculation is in measure_like', () => {
      vis.create(element, {});
      const addError = jest.fn();
      const clearErrors = jest.fn();
      const prevAddError = vis.addError;
      const prevClearErrors = vis.clearErrors;
      vis.addError = addError;
      vis.clearErrors = clearErrors;

      try {
        const doneRendering = jest.fn();
        const tableCalcQueryResponse: any = {
          data: [],
          pivots: [],
          fields: {
            pivots: [],
            dimensions: [
              {name: 'dim1', label: 'Dim 1'},
              {name: 'dim2', label: 'Dim 2'},
            ],
            dimension_like: [
              {name: 'dim1', label: 'Dim 1'},
              {name: 'dim2', label: 'Dim 2'},
            ],
            measures: [],
            measure_like: [{name: 'tc1', label: 'Table Calc', value_format: '#,##0'}],
          },
        };
        const tableCalcData = [
          {
            dim1: {value: 'Stage A'},
            dim2: {value: 'Stage B'},
            tc1: {value: 42},
          },
        ];

        vis.updateAsync!(
          tableCalcData,
          element,
          {},
          tableCalcQueryResponse,
          undefined,
          doneRendering
        );

        expect(addError).not.toHaveBeenCalled();
        expect(doneRendering).toHaveBeenCalledTimes(1);
        expect(element.querySelectorAll('path.link').length).toBeGreaterThan(0);
      } finally {
        vis.addError = prevAddError;
        vis.clearErrors = prevClearErrors;
      }
    });

    it('should render when a dimension-like table calculation supplies the second dimension', () => {
      vis.create(element, {});
      const addError = jest.fn();
      const prevAddError = vis.addError;
      vis.addError = addError;

      try {
        const doneRendering = jest.fn();
        const dimCalcQueryResponse: any = {
          data: [],
          pivots: [],
          fields: {
            pivots: [],
            dimensions: [{name: 'dim1', label: 'Dim 1'}],
            dimension_like: [
              {name: 'dim1', label: 'Dim 1'},
              {name: 'dim_tc', label: 'Dim Table Calc'},
            ],
            measures: [{name: 'm1', label: 'Measure 1', value_format: '#,##0'}],
            measure_like: [{name: 'm1', label: 'Measure 1', value_format: '#,##0'}],
          },
        };
        const dimCalcData = [
          {
            dim1: {value: 'Stage A'},
            dim_tc: {value: 'Stage B'},
            m1: {value: 75},
          },
        ];

        vis.updateAsync!(
          dimCalcData,
          element,
          {},
          dimCalcQueryResponse,
          undefined,
          doneRendering
        );

        expect(addError).not.toHaveBeenCalled();
        expect(doneRendering).toHaveBeenCalledTimes(1);
        expect(element.querySelectorAll('path.link').length).toBeGreaterThan(0);
      } finally {
        vis.addError = prevAddError;
      }
    });

    it('should report Too Many Measures when measure_like has a measure plus a numeric table calculation', () => {
      vis.create(element, {});
      const addError = jest.fn();
      const prevAddError = vis.addError;
      vis.addError = addError;

      try {
        const doneRendering = jest.fn();
        const tooManyMeasuresResponse: any = {
          data: [],
          pivots: [],
          fields: {
            pivots: [],
            dimensions: [
              {name: 'dim1', label: 'Dim 1'},
              {name: 'dim2', label: 'Dim 2'},
            ],
            dimension_like: [
              {name: 'dim1', label: 'Dim 1'},
              {name: 'dim2', label: 'Dim 2'},
            ],
            measures: [{name: 'm1', label: 'Measure 1'}],
            measure_like: [
              {name: 'm1', label: 'Measure 1'},
              {name: 'tc1', label: 'Table Calc'},
            ],
          },
        };

        vis.updateAsync!(
          validData,
          element,
          {},
          tooManyMeasuresResponse,
          undefined,
          doneRendering
        );

        expect(addError).toHaveBeenCalledWith({
          title: 'Too Many Measures',
          message: 'This visualization requires exactly 1 measure.',
          group: 'mes-req',
        });
        expect(doneRendering).toHaveBeenCalledTimes(1);
        expect(element.querySelectorAll('path.link').length).toBe(0);
      } finally {
        vis.addError = prevAddError;
      }
    });

    it('should render consistently when only dimensions and measures are provided without *_like fields', () => {
      vis.create(element, {});
      const addError = jest.fn();
      const prevAddError = vis.addError;
      vis.addError = addError;

      try {
        const doneRendering = jest.fn();
        const fallbackQueryResponse: any = {
          data: [],
          pivots: [],
          fields: {
            pivots: [],
            dimensions: [
              {name: 'dim1', label: 'Dim 1'},
              {name: 'dim2', label: 'Dim 2'},
            ],
            measures: [{name: 'm1', label: 'Measure 1', value_format: '#,##0'}],
          },
        };

        vis.updateAsync!(
          validData,
          element,
          {},
          fallbackQueryResponse,
          undefined,
          doneRendering
        );

        expect(addError).not.toHaveBeenCalled();
        expect(doneRendering).toHaveBeenCalledTimes(1);
        expect(element.querySelectorAll('path.link').length).toBeGreaterThan(0);
      } finally {
        vis.addError = prevAddError;
      }
    });
  });
});
