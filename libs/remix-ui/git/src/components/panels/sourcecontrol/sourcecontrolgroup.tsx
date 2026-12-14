import React, { useState } from "react";
import { Accordion } from "react-bootstrap";
import { sourceControlGroup } from "../../../types";
import { SourceControlGroupNavigation } from "../../navigation/sourcecontrolgroup";
import { SourceControlItem } from "./sourcecontrolitem";

export interface SourceControGroupProps {
  group: sourceControlGroup
}

export const SourceControGroup = (props: SourceControGroupProps) => {
  const { group } = props;
  const [activePanel, setActivePanel] = useState<string>("0");

  return (<>
    {group.group.length > 0 ?
      <Accordion activeKey={activePanel} defaultActiveKey="">
        <SourceControlGroupNavigation group={group} eventKey="0" activePanel={activePanel} callback={setActivePanel} />
        <Accordion.Collapse className="ps-2 border-start ms-1" eventKey="0">
          <>
            {group.group.map((file, index) => {
              return (<SourceControlItem key={index} group={group} file={file}></SourceControlItem>)
            })}
          </>
        </Accordion.Collapse>
      </Accordion> : <></>}
  </>)
}
